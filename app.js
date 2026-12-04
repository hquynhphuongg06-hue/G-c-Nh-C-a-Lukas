(() => {
  const cfg = window.APP_CONFIG || {};
  const ready = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") &&
                cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const supabase = ready ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const colors = ["Đen","Đỏ","Vàng","Tím","Xanh lá","Xanh biển","Xám","Hồng","Bạc kim","Cam","Trắng","Nâu"];
  const paper = ["Trắng","Đen","Nâu","Đỏ","Xanh lá","Hồng","Xanh biển"];
  const $ = id => document.getElementById(id);
  const money = n => new Intl.NumberFormat("vi-VN").format(n) + "đ";
  const todayISO = () => {
    const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };
  const localDate = d => new Intl.DateTimeFormat("vi-VN",{day:"2-digit",month:"2-digit",year:"numeric"}).format(d);
  const fill = (id, list) => { $(id).innerHTML = list.map(x => `<option value="${x}">${x}</option>`).join(""); };
  fill("inkColor", colors); fill("paperColor", paper);
  $("mixOptions").innerHTML = colors.map(color =>
    `<label class="check-wrap"><input type="checkbox" name="mixColor" value="${color}"> ${color}</label>`
  ).join("");
  const mixInputs = [...$("mixOptions").querySelectorAll("input")];
  const selectedMix = () => mixInputs.filter(input => input.checked).map(input => input.value);
  $("mixColors").addEventListener("change", event => {
    if (event.target === $("noMix") && $("noMix").checked) {
      mixInputs.forEach(input => { input.checked = false; });
    }
    $("noMix").checked = selectedMix().length === 0;
    calculate();
  });
  $("orderDate").value = localDate(new Date());
  $("dueDate").min = todayISO();

  function countWords(s) { return s.trim() ? s.trim().split(/\s+/u).length : 0; }
  function mainTextPrice(n) {
    if (n === 0) return 0;
    if (n === 1) return 9000;
    if (n === 2) return 25000;
    if (n === 3) return 30000;
    return 30000 + (n - 3) * 4000;
  }
  function rushFee(dueISO, now = new Date()) {
    if (!dueISO) return null;
    const [y,m,d] = dueISO.split("-").map(Number);
    const due = new Date(y,m-1,d,23,59,59,999);
    const orderDay = new Date(now.getFullYear(),now.getMonth(),now.getDate());
    const dueDay = new Date(y,m-1,d);
    const dayDiff = Math.round((dueDay-orderDay)/86400000);
    if (dayDiff < 0) return {fee:null, label:"Ngày hoàn không hợp lệ"};
    if (dayDiff === 0) {
      const hours = (due-now)/3600000;
      if (hours >= 18) return {fee:20000,label:"Trong ngày (còn từ 18 giờ trở lên)"};
      if (hours >= 12) return {fee:22000,label:"Trong ngày (còn từ 12 đến dưới 18 giờ)"};
      if (hours >= 6) return {fee:25000,label:"Trong ngày (còn từ 6 đến dưới 12 giờ)"};
      if (hours >= 4) return {fee:27000,label:"Trong ngày (còn từ 4 đến dưới 6 giờ)"};
      return {fee:30000,label:"Trong ngày (còn dưới 4 giờ)"};
    }
    const fees = {1:15000,2:10000,3:8000,4:5000,5:3000,6:2000};
    return {fee:dayDiff > 7 ? 0 : (fees[dayDiff] ?? 0),label:`Còn ${dayDiff} ngày`};
  }
  function calculate() {
    const words = countWords($("mainText").value);
    const base = mainTextPrice(words);
    const mix = selectedMix().length * 3000;
    const trim = $("trim").value === "yes" ? 5000 : 0;
    const rush = rushFee($("dueDate").value);
    $("wordCount").textContent = words;
    $("mainPrice").textContent = money(base);
    $("mixPrice").textContent = money(mix);
    $("trimPrice").textContent = money(trim);
    $("rushPrice").textContent = rush && rush.fee !== null ? money(rush.fee) : "—";
    $("totalPrice").textContent = rush && rush.fee !== null ? money(base+mix+trim+rush.fee) : "Chọn ngày hoàn";
    $("timeNote").textContent = !rush ? "Chọn ngày hoàn để xem thời gian còn lại và phụ phí." :
      rush.fee === null ? rush.label : `${rush.label} · Phụ phí ${money(rush.fee)}.`;
    return {rush};
  }
  ["mainText","trim","dueDate"].forEach(id => $(id).addEventListener("input",calculate));
  $("dueDate").addEventListener("change",calculate);
  calculate();

  $("copyAccount").addEventListener("click", async () => {
    const account = $("accountNumber");
    const status = $("copyStatus");
    try {
      await navigator.clipboard.writeText(account.textContent);
      status.textContent = "Đã sao chép số tài khoản.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(account);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Đã bôi đen số tài khoản. Hãy sao chép phần được chọn.";
    }
  });

  $("orderForm").addEventListener("submit", async e => {
    e.preventDefault();
    const msg = $("formMessage"), btn = $("submitButton");
    msg.className = "message"; msg.textContent = "";
    if (!supabase) {
      msg.className = "message error";
      msg.textContent = "Website chưa được kết nối Supabase. Chủ shop cần hoàn tất cấu hình trong file config.js.";
      return;
    }
    const calc = calculate();
    if (! $("dueDate").value || calc.rush?.fee === null) {
      msg.className = "message error"; msg.textContent = "Vui lòng chọn ngày hoàn hợp lệ."; return;
    }
    const payload = {
      customer_name: $("customerName").value.trim(),
      main_text: $("mainText").value.trim(),
      sub_text: $("subText").value.trim(),
      ink_color: $("inkColor").value,
      mix_color: selectedMix().join(", ") || "Không mix màu",
      trim: $("trim").value === "yes",
      paper_color: $("paperColor").value,
      due_date: $("dueDate").value,
      notes: $("notes").value.trim()
    };
    if (!payload.customer_name || !payload.main_text) {
      msg.className = "message error"; msg.textContent = "Vui lòng điền tên khách hàng và text chính."; return;
    }
    btn.disabled = true; btn.textContent = "Đang gửi đơn...";
    const {data,error} = await supabase.rpc("submit_order", { order_details: payload }).single();
    btn.disabled = false; btn.innerHTML = 'Gửi đơn hàng <span>♡</span>';
    if (error) {
      msg.className = "message error";
      msg.textContent = "Chưa gửi được đơn. Vui lòng thử lại hoặc liên hệ shop. (" + error.message + ")";
      return;
    }
    msg.className = "message success";
    msg.innerHTML = `Đã gửi đơn thành công! Mã đơn: <strong>${String(data.id).slice(0,8).toUpperCase()}</strong>. Tổng tạm tính: <strong>${money(data.total_price)}</strong>. Shop sẽ kiểm tra và xác nhận đơn nhé.`;
    $("orderForm").reset();
    $("orderDate").value = localDate(new Date()); $("dueDate").min = todayISO();
    calculate(); window.scrollTo({top:0,behavior:"smooth"});
  });
})();
