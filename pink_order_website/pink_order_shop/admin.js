(() => {
  const cfg = window.APP_CONFIG || {};
  const ready = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") &&
                cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const sb = ready ? window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY) : null;
  const $ = id => document.getElementById(id);
  const money = n => new Intl.NumberFormat("vi-VN").format(Number(n)||0)+"đ";
  const fmtDate = s => s ? new Intl.DateTimeFormat("vi-VN").format(new Date(s+"T00:00:00")) : "—";
  let orders = [];

  function message(id,text,type="") { const el=$(id); el.textContent=text; el.className="message "+type; }
  function escapeHtml(s="") { return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

  async function sessionCheck() {
    if (!sb) { message("loginMessage","Chưa cấu hình Supabase trong config.js.","error"); return; }
    const {data} = await sb.auth.getSession();
    if (data.session) showDashboard(); else { $("loginPanel").hidden=false; $("dashboard").hidden=true; }
  }
  function showDashboard() { $("loginPanel").hidden=true; $("dashboard").hidden=false; loadAll(); }
  $("loginForm").addEventListener("submit",async e=>{
    e.preventDefault();
    if (!sb) return;
    message("loginMessage","Đang đăng nhập...");
    const {error}=await sb.auth.signInWithPassword({email:$("email").value,password:$("password").value});
    if(error) message("loginMessage","Đăng nhập không thành công. Kiểm tra email và mật khẩu.","error");
    else showDashboard();
  });
  $("logout").addEventListener("click",async()=>{await sb.auth.signOut(); $("dashboard").hidden=true; $("loginPanel").hidden=false;});
  async function loadAll() {
    await Promise.all([loadOrders(),loadQr()]);
  }
  async function loadOrders() {
    const {data,error}=await sb.from("orders").select("*").order("due_date",{ascending:true}).order("created_at",{ascending:true});
    if(error){message("ordersMessage","Không tải được đơn hàng: "+error.message,"error");return;}
    orders=data||[]; renderOrders();
  }
  function renderOrders() {
    const q=$("searchOrders").value.trim().toLocaleLowerCase("vi");
    const list=orders.filter(o=>o.customer_name.toLocaleLowerCase("vi").includes(q));
    $("ordersBody").innerHTML=list.length ? list.map(o=>`
      <tr>
        <td><strong>${escapeHtml(o.customer_name)}</strong><small>${new Date(o.created_at).toLocaleString("vi-VN")}</small></td>
        <td>${escapeHtml(o.main_text)}${o.sub_text?`<small>Phụ: ${escapeHtml(o.sub_text)}</small>`:""}</td>
        <td>${fmtDate(o.due_date)}</td>
        <td><strong>${money(o.total_price)}</strong></td>
        <td><label class="check-wrap"><input type="checkbox" data-complete="${o.id}" ${o.completed?"checked":""}><span>${o.completed?"Đã xong":"Chưa xong"}</span></label></td>
        <td><button class="detail-button" data-detail="${o.id}">Chi tiết</button></td>
      </tr>`).join("") : `<tr><td colspan="6" class="empty-cell">Chưa có đơn hàng phù hợp.</td></tr>`;
    $("statOrders").textContent=orders.length;
    $("statExpected").textContent=money(orders.reduce((s,o)=>s+Number(o.total_price||0),0));
    $("statRevenue").textContent=money(orders.filter(o=>o.completed).reduce((s,o)=>s+Number(o.total_price||0),0));
    $("statPending").textContent=orders.filter(o=>!o.completed).length;
  }
  $("searchOrders").addEventListener("input",renderOrders);
  $("ordersBody").addEventListener("change",async e=>{
    const id=e.target.dataset.complete;if(!id)return;
    const {error}=await sb.from("orders").update({completed:e.target.checked}).eq("id",id);
    if(error){message("ordersMessage","Không cập nhật được trạng thái: "+error.message,"error");e.target.checked=!e.target.checked;}
    else {message("ordersMessage","Đã cập nhật trạng thái đơn hàng.","success");await loadOrders();}
  });
  $("ordersBody").addEventListener("click",e=>{
    const id=e.target.dataset.detail;if(!id)return;
    const o=orders.find(x=>x.id===id);if(!o)return;
    const rows=[
      ["Tên khách hàng",o.customer_name],["Text chính",o.main_text],["Text phụ",o.sub_text||"Không có"],
      ["Màu mực",o.ink_color],["Mix màu",o.mix_color],["Tỉa",o.trim?"Có":"Không"],
      ["Màu giấy",o.paper_color],["Ngày đặt",new Date(o.created_at).toLocaleString("vi-VN")],
      ["Ngày hoàn",fmtDate(o.due_date)],["Lưu ý",o.notes||"Không có"],["Tổng tiền",money(o.total_price)],
      ["Trạng thái",o.completed?"Đã hoàn thành":"Chưa hoàn thành"]
    ];
    $("detailContent").innerHTML=rows.map(([k,v])=>`<div class="detail-row"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`).join("");
    $("detailDialog").showModal();
  });
  $("closeDialog").addEventListener("click",()=>$("detailDialog").close());

  async function loadQr() {
    const {data}=await sb.from("shop_settings").select("qr_url").eq("id",1).maybeSingle();
    if(data?.qr_url){$("adminQrPreview").src=data.qr_url;$("adminQrPreview").hidden=false;}
  }
  $("qrUpload").addEventListener("change",async e=>{
    const file=e.target.files[0];if(!file)return;
    if(!file.type.startsWith("image/")){message("qrUploadStatus","Vui lòng chọn tệp hình ảnh.","error");return;}
    if(file.size>5*1024*1024){message("qrUploadStatus","Ảnh tối đa 5 MB.","error");return;}
    message("qrUploadStatus","Đang tải ảnh lên...");
    const path=`qr/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const {error:upErr}=await sb.storage.from("shop-assets").upload(path,file,{upsert:true,contentType:file.type});
    if(upErr){message("qrUploadStatus","Tải ảnh thất bại: "+upErr.message,"error");return;}
    const {data:urlData}=sb.storage.from("shop-assets").getPublicUrl(path);
    const {error:saveErr}=await sb.from("shop_settings").upsert({id:1,qr_url:urlData.publicUrl,updated_at:new Date().toISOString()});
    if(saveErr){message("qrUploadStatus","Ảnh đã tải lên nhưng chưa lưu được cài đặt: "+saveErr.message,"error");return;}
    $("adminQrPreview").src=urlData.publicUrl;$("adminQrPreview").hidden=false;
    message("qrUploadStatus","Đã cập nhật ảnh QR. Khách sẽ thấy ảnh mới.","success");
  });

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