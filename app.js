(() => {
  const cfg = window.APP_CONFIG || {};
  const ready = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") &&
                cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const supabase = ready && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const paper = ["Trắng","Đen","Nâu","Đỏ","Xanh lá","Hồng","Xanh biển"];
  const $ = id => document.getElementById(id);
  const money = n => new Intl.NumberFormat("vi-VN").format(n) + "đ";
  const todayISO = () => {
    const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };
  const localDate = d => new Intl.DateTimeFormat("vi-VN",{day:"2-digit",month:"2-digit",year:"numeric"}).format(d);
  const form = $("orderForm");
  const firstOrder = $("firstOrder");
  const secondOrder = $("secondOrder");
  const customerName = $("customerName");
  const historyKey = "pink-order-history:" + location.pathname.replace(/index\.html$/, "");
  const orderFields = [];

  function setupOrder(container, suffix = "") {
    const field = id => container.querySelector("#" + id + suffix);
    const mixInputs = [...field("mixOptions").querySelectorAll("input")];
    const fill = (id, values) => {
      field(id).replaceChildren(...values.map(value => new Option(value, value)));
    };
    fill("inkColor", mixInputs.map(input => input.value));
    fill("paperColor", paper);
    const selectedMix = () => mixInputs.filter(input => input.checked).map(input => input.value);
    const noMix = field("noMix");
    field("mixColors").addEventListener("change", event => {
      if (event.target === noMix && noMix.checked) {
        mixInputs.forEach(input => { input.checked = false; });
      }
      noMix.checked = selectedMix().length === 0;
    });
    field("orderDate").value = localDate(new Date());
    field("dueDate").min = todayISO();
    orderFields.push({field, selectedMix});
  }

  setupOrder(firstOrder);
  $("addOrder").addEventListener("click", () => {
    const clone = firstOrder.cloneNode(true);
    clone.querySelector("#customerName").closest("label").remove();
    clone.querySelector("h2").textContent = "Đơn thứ hai";
    clone.querySelector(".section-heading p").remove();
    clone.querySelector(".total-section h2").textContent = "Tạm tính đơn thứ hai";
    clone.querySelectorAll("[id]").forEach(element => { element.id += "-second"; });
    clone.querySelectorAll("input, select, textarea").forEach(input => {
      if (input.type === "checkbox") input.checked = input.defaultChecked;
      else input.value = input.tagName === "SELECT" ? input.options[0]?.value ?? "" : input.defaultValue;
    });
    secondOrder.replaceChildren(...clone.children);
    secondOrder.hidden = false;
    $("removeOrder").hidden = false;
    $("addOrder").hidden = true;
    $("coupleTotal").hidden = false;
    setupOrder(secondOrder, "-second");
    $("totalPrice").closest(".grand-total").firstElementChild.textContent = "Tổng đơn thứ nhất";
    refreshPrices();
    $("mainText-second").focus();
  });

  function removeSecondOrder() {
    if (secondOrder.hidden) return;
    orderFields.pop();
    secondOrder.replaceChildren();
    secondOrder.hidden = true;
    $("removeOrder").hidden = true;
    $("addOrder").hidden = false;
    $("coupleTotal").hidden = true;
    $("totalPrice").closest(".grand-total").firstElementChild.textContent = "Tổng cộng";
    refreshPrices();
  }

  $("removeOrder").addEventListener("click", () => {
    removeSecondOrder();
    $("addOrder").focus();
  });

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
  function calculate({field, selectedMix}) {
    const words = countWords(field("mainText").value);
    const base = mainTextPrice(words);
    const mix = selectedMix().length * 3000;
    const trim = field("trim").value === "yes" ? 5000 : 0;
    const rush = rushFee(field("dueDate").value);
    field("wordCount").textContent = words;
    field("mainPrice").textContent = money(base);
    field("mixPrice").textContent = money(mix);
    field("trimPrice").textContent = money(trim);
    field("rushPrice").textContent = rush && rush.fee !== null ? money(rush.fee) : "—";
    field("totalPrice").textContent = rush && rush.fee !== null ? money(base+mix+trim+rush.fee) : "Chọn ngày hoàn";
    field("timeNote").textContent = !rush ? "Chọn ngày hoàn để xem thời gian còn lại và phụ phí." :
      rush.fee === null ? rush.label : `${rush.label} · Phụ phí ${money(rush.fee)}.`;
    return rush?.fee == null ? null : base + mix + trim + rush.fee;
  }

  function refreshPrices() {
    const prices = orderFields.map(calculate);
    $("combinedPrice").textContent = prices.includes(null)
      ? "Chọn ngày hoàn"
      : money(prices.reduce((total, price) => total + price, 0));
    return prices;
  }

  form.addEventListener("input", refreshPrices);
  form.addEventListener("change", refreshPrices);
  refreshPrices();

  function readHistory() {
    try {
      const data = JSON.parse(localStorage.getItem(historyKey) || "[]");
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function renderHistory(entries) {
    const container = $("historyEntries");
    container.replaceChildren();
    if (!entries.length) {
      container.textContent = "Chưa có đơn nào lưu trên trình duyệt này.";
      return;
    }
    const [field, direction] = $("sortHistory").value.split("-");
    const sorted = [...entries].sort((a, b) => {
      const placed = Date.parse(a.sent_at) - Date.parse(b.sent_at);
      const difference = field === "due" ? a.due_date.localeCompare(b.due_date) : placed;
      return difference * (direction === "desc" ? -1 : 1);
    });
    for (const entry of sorted) {
      const item = document.createElement("details");
      const heading = document.createElement("summary");
      heading.textContent = `Mã ${orderCode(entry.id)} · ${entry.main_text} · ${money(entry.total_price)}`;
      const info = document.createElement("dl");
      for (const [label, value] of [
        ["Gửi lúc", new Date(entry.sent_at).toLocaleString("vi-VN")],
        ["Tên khách", entry.customer_name], ["Text phụ", entry.sub_text || "—"],
        ["Ngày hoàn", entry.due_date.split("-").reverse().join("/")],
        ["Màu mực", entry.ink_color], ["Mix màu", entry.mix_color],
        ["Tỉa", entry.trim ? "Có" : "Không"], ["Màu giấy", entry.paper_color],
        ["Ghi chú", entry.notes || "—"]
      ]) {
        const term = document.createElement("dt");
        const description = document.createElement("dd");
        term.textContent = label;
        description.textContent = value;
        info.append(term, description);
      }
      item.append(heading, info);
      container.append(item);
    }
  }

  function orderCode(id) {
    return String(id).slice(0, 8).toUpperCase();
  }

  let history = readHistory();
  renderHistory(history);
  $("sortHistory").addEventListener("change", () => renderHistory(history));
  window.addEventListener("storage", event => {
    if (event.key === historyKey || event.key === null) {
      history = readHistory();
      renderHistory(history);
    }
  });

  $("copyAccount").addEventListener("click", async () => {
    const account = $("accountNumber");
    const status = $("copyStatus");
    try {
      await navigator.clipboard.writeText(account.value);
      status.textContent = "Đã sao chép số tài khoản.";
      return;
    } catch {
      account.focus();
      account.select();
      account.setSelectionRange(0, account.value.length);
    }

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      // Keep the account number selected for manual copying.
    }
    if (copied) $("copyAccount").focus();
    status.textContent = copied
      ? "Đã sao chép số tài khoản."
      : "Đã chọn số tài khoản. Nhấn Ctrl+C hoặc chạm giữ và chọn Sao chép.";
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const msg = $("formMessage");
    const button = $("submitButton");
    if (button.disabled) return;
    msg.className = "message error";
    msg.textContent = "";
    if (!supabase) {
      msg.textContent = "Website chưa được kết nối Supabase. Chủ shop cần hoàn tất cấu hình trong file config.js.";
      return;
    }
    if (refreshPrices().includes(null)) {
      msg.textContent = "Vui lòng chọn ngày hoàn hợp lệ cho từng đơn.";
      return;
    }
    const payloads = orderFields.map(({field, selectedMix}) => ({
      customer_name: customerName.value.trim(),
      main_text: field("mainText").value.trim(),
      sub_text: field("subText").value.trim(),
      ink_color: field("inkColor").value,
      mix_color: selectedMix().join(", ") || "Không mix màu",
      trim: field("trim").value === "yes",
      paper_color: field("paperColor").value,
      due_date: field("dueDate").value,
      notes: field("notes").value.trim()
    }));
    if (payloads.some(order => !order.customer_name || !order.main_text)) {
      msg.textContent = "Vui lòng điền tên khách hàng và text chính cho từng đơn.";
      return;
    }

    button.disabled = true;
    $("addOrder").disabled = true;
    $("removeOrder").disabled = true;
    button.textContent = "Đang gửi đơn...";
    try {
      let receipts;
      if (payloads.length === 1) {
        const {data, error} = await supabase.rpc("submit_order", {order_details: payloads[0]}).single();
        if (error) throw error;
        receipts = [data];
      } else {
        const {data, error} = await supabase.rpc("submit_couple_orders", {order_details: payloads});
        if (error) throw error;
        receipts = data;
      }

      const sentAt = new Date().toISOString();
      const entries = receipts.map((receipt, index) => ({
        ...payloads[index], ...receipt, sent_at: sentAt
      }));
      const total = entries.reduce((sum, entry) => sum + Number(entry.total_price), 0);
      msg.className = "message success";
      msg.textContent = `Đã gửi ${entries.length} đơn. Mã đơn: ${entries.map(entry => orderCode(entry.id)).join(", ")}. Tổng tiền: ${money(total)}.`;
      const savedHistory = readHistory();
      const savedIds = new Set(savedHistory.map(entry => entry.id));
      history = [...entries, ...savedHistory, ...history.filter(entry => !savedIds.has(entry.id))];
      try {
        localStorage.setItem(historyKey, JSON.stringify(history));
      } catch {
        msg.textContent += " Trình duyệt không lưu được lịch sử. Hãy ghi lại mã đơn.";
      }
      renderHistory(history);
      form.reset();
      removeSecondOrder();
      $("orderDate").value = localDate(new Date());
      $("dueDate").min = todayISO();
      refreshPrices();
    } catch (error) {
      msg.className = "message error";
      msg.textContent = "Chưa nhận được xác nhận gửi đơn. (" + error.message + ")";
    } finally {
      button.disabled = false;
      $("addOrder").disabled = false;
      $("removeOrder").disabled = false;
      button.textContent = "Gửi đơn hàng";
    }
  });
})();
