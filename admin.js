(() => {
  const cfg = window.APP_CONFIG || {};
  const ready = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") &&
                cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const sb = ready ? window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY) : null;
  const $ = id => document.getElementById(id);
  const money = n => new Intl.NumberFormat("vi-VN").format(Number(n)||0)+"đ";
  const fmtDate = s => s ? new Intl.DateTimeFormat("vi-VN").format(new Date(s+"T00:00:00")) : "—";
  const vietnamTimeZone = "Asia/Ho_Chi_Minh";
  const placedDate = new Intl.DateTimeFormat("sv-SE", {timeZone: vietnamTimeZone});
  const placedDateTime = new Intl.DateTimeFormat("vi-VN", {
    timeZone: vietnamTimeZone, dateStyle: "short", timeStyle: "short"
  });
  let orders = [];
  let detailOrderId;

  function message(id,text,type="") { const el=$(id); el.textContent=text; el.className="message "+type; }
  function escapeHtml(s="") { return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

  async function sessionCheck() {
    if (!sb) { message("loginMessage","Chưa cấu hình Supabase trong config.js.","error"); return; }
    const {data} = await sb.auth.getSession();
    if (data.session) showDashboard(); else { $("loginPanel").hidden=false; $("dashboard").hidden=true; }
  }
  function showDashboard() { message("ordersMessage", ""); $("loginPanel").hidden=true; $("dashboard").hidden=false; loadOrders(); }
  $("loginForm").addEventListener("submit",async e=>{
    e.preventDefault();
    if (!sb) return;
    message("loginMessage","Đang đăng nhập...");
    const {error}=await sb.auth.signInWithPassword({email:$("email").value,password:$("password").value});
    if(error) message("loginMessage","Đăng nhập không thành công. Kiểm tra email và mật khẩu.","error");
    else showDashboard();
  });
  $("logout").addEventListener("click",async()=>{await sb.auth.signOut(); $("dashboard").hidden=true; $("loginPanel").hidden=false;});
  async function loadOrders() {
    const {data,error}=await sb.from("orders").select("*").order("due_date",{ascending:true}).order("created_at",{ascending:true});
    if (error) {
      renderOrders();
      message("ordersMessage", "Không tải được đơn hàng: " + error.message, "error");
      return;
    }
    orders=data||[]; renderOrders();
  }
  function compareOrders(a, b) {
    const [field, direction] = $("sortOrders").value.split("-");
    const placed = Date.parse(a.created_at) - Date.parse(b.created_at);
    const difference = field === "due" ? a.due_date.localeCompare(b.due_date) : placed;
    return difference * (direction === "desc" ? -1 : 1) || placed;
  }

  function renderOrders() {
    const q=$("searchOrders").value.trim().toLocaleLowerCase("vi");
    const list=orders.filter(o=>o.customer_name.toLocaleLowerCase("vi").includes(q)).sort(compareOrders);
    $("ordersBody").innerHTML=list.length ? list.map(o=>`
      <tr>
        <td><strong>${escapeHtml(o.customer_name)}</strong><small>${placedDateTime.format(new Date(o.created_at))}</small></td>
        <td>${escapeHtml(o.main_text)}${o.sub_text?`<small>Phụ: ${escapeHtml(o.sub_text)}</small>`:""}</td>
        <td>${fmtDate(o.due_date)}</td>
        <td><strong>${money(o.total_price)}</strong></td>
        <td><label class="check-wrap"><input type="checkbox" data-complete="${o.id}" ${o.completed?"checked":""}><span>${o.completed?"Đã xong":"Chưa xong"}</span></label></td>
        <td><div class="order-actions"><button class="detail-button" data-detail="${o.id}">Chi tiết</button><button class="detail-button delete-order" data-delete="${o.id}">Xóa đơn</button></div></td>
      </tr>`).join("") : `<tr><td colspan="6" class="empty-cell">Chưa có đơn hàng phù hợp.</td></tr>`;
    $("statOrders").textContent=orders.length;
    $("statExpected").textContent=money(orders.reduce((s,o)=>s+Number(o.total_price||0),0));
    $("statRevenue").textContent=money(orders.filter(o=>o.completed).reduce((s,o)=>s+Number(o.total_price||0),0));
    $("statPending").textContent=orders.filter(o=>!o.completed).length;
  }
  $("searchOrders").addEventListener("input",renderOrders);
  $("sortOrders").addEventListener("change",renderOrders);
  $("ordersBody").addEventListener("change",async e=>{
    const id=e.target.dataset.complete;if(!id)return;
    const {error}=await sb.from("orders").update({completed:e.target.checked}).eq("id",id);
    if(error){message("ordersMessage","Không cập nhật được trạng thái: "+error.message,"error");e.target.checked=!e.target.checked;}
    else {message("ordersMessage","Đã cập nhật trạng thái đơn hàng.","success");await loadOrders();}
  });
  $("ordersBody").addEventListener("click", async event => {
    const button = event.target.closest("[data-delete]");
    if (!button || button.disabled) return;
    const order = orders.find(item => item.id === button.dataset.delete);
    if (!order || !window.confirm(`Xóa đơn của ${order.customer_name}? Thao tác này không thể hoàn tác.`)) return;
    button.disabled = true;
    try {
      const {data, error} = await sb.from("orders").delete().eq("id", order.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) {
        await loadOrders();
        message("ordersMessage", "Đơn đã được xóa trước đó hoặc tài khoản thiếu quyền xóa.", "error");
        return;
      }
      orders = orders.filter(item => item.id !== order.id);
      renderOrders();
      message("ordersMessage", "Đã xóa đơn hàng.", "success");
    } catch (error) {
      message("ordersMessage", "Không xóa được đơn: " + error.message, "error");
    } finally {
      button.disabled = false;
    }
  });
  function renderDetails(o) {
    $("editCreatedDate").value = placedDate.format(new Date(o.created_at));
    $("editDueDate").value = o.due_date;
    const rows=[
      ["Tên khách hàng",o.customer_name],["Text chính",o.main_text],["Text phụ",o.sub_text||"Không có"],
      ["Màu mực",o.ink_color],["Mix màu",o.mix_color],["Tỉa",o.trim?"Có":"Không"],
      ["Màu giấy",o.paper_color],["Ngày đặt",placedDateTime.format(new Date(o.created_at))],
      ["Ngày hoàn",fmtDate(o.due_date)],["Lưu ý",o.notes||"Không có"],["Tổng tiền",money(o.total_price)],
      ["Trạng thái",o.completed?"Đã hoàn thành":"Chưa hoàn thành"]
    ];
    $("detailContent").innerHTML=rows.map(([k,v])=>`<div class="detail-row"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`).join("");
  }

  $("ordersBody").addEventListener("click", event => {
    const id = event.target.dataset.detail;
    const order = orders.find(item => item.id === id);
    if (!order) return;
    detailOrderId = id;
    renderDetails(order);
    message("editDatesMessage", "");
    $("detailDialog").showModal();
  });

  $("editOrderDates").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("saveOrderDates");
    const order = orders.find(item => item.id === detailOrderId);
    if (!order || button.disabled) return;

    const placed = $("editCreatedDate").value;
    const due = $("editDueDate").value;
    if (!placed || !due || due < placed) {
      message("editDatesMessage", "Ngày hoàn phải từ ngày đặt trở đi.", "error");
      return;
    }
    const oldDate = placedDate.format(new Date(order.created_at));
    const changes = {};
    if (placed !== oldDate) {
      const dayShift = Date.parse(placed) - Date.parse(oldDate);
      changes.created_at = new Date(Date.parse(order.created_at) + dayShift).toISOString();
    }
    if (due !== order.due_date) changes.due_date = due;
    if (!Object.keys(changes).length) {
      message("editDatesMessage", "Chưa có thay đổi.");
      return;
    }

    button.disabled = true;
    try {
      const {data, error} = await sb.from("orders").update(changes)
        .eq("id", order.id).select("*").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Không tìm thấy đơn hoặc tài khoản thiếu quyền sửa.");
      orders = orders.map(item => item.id === order.id ? data : item);
      renderOrders();
      if (detailOrderId === order.id) {
        renderDetails(data);
        message("editDatesMessage", "Đã lưu ngày đặt và ngày hoàn.", "success");
      }
    } catch (error) {
      if (detailOrderId === order.id) message("editDatesMessage", "Không lưu được ngày: " + error.message, "error");
    } finally {
      button.disabled = false;
    }
  });
  $("closeDialog").addEventListener("click",()=>$("detailDialog").close());

  function csvCell(v){return '"'+String(v??"").replace(/"/g,'""')+'"';}
  $("exportCsv").addEventListener("click",()=>{
    const headers=["Mã đơn","Tên khách hàng","Text chính","Text phụ","Màu mực","Mix màu","Tỉa","Màu giấy","Ngày đặt","Ngày hoàn","Lưu ý","Tổng tiền (VND)","Hoàn thành"];
    const rows=orders.map(o=>[o.id,o.customer_name,o.main_text,o.sub_text,o.ink_color,o.mix_color,o.trim?"Có":"Không",o.paper_color,o.created_at,o.due_date,o.notes,o.total_price,o.completed?"Có":"Không"]);
    const csv="\uFEFF"+[headers,...rows].map(r=>r.map(csvCell).join(",")).join("\r\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="danh-sach-don-hang.csv";a.click();URL.revokeObjectURL(url);
  });
  sessionCheck();
})();
