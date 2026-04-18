// --- MODULE GIAO DIỆN & TOAST ---
const UI = {
  toggleSidebar() {
    document.getElementById("sidebar").classList.toggle("active");
    document.getElementById("mobileOverlay").classList.toggle("active");
  },

  showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;

    const icon = type === "success" ? "check-circle" : "alert-circle";
    toast.innerHTML = `<i data-lucide="${icon}" style="color: var(--${type})"></i> <span>${message}</span>`;

    container.appendChild(toast);
    lucide.createIcons();

    // Tự động xóa
    setTimeout(() => {
      toast.style.animation = "slideIn 0.3s reverse forwards";
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  },
};

// --- MODULE XÁC THỰC ---
const Auth = {
  login() {
    const u = document.getElementById("username").value;
    const p = document.getElementById("password").value;
    if (u === "admin" && p === "123") {
      document.getElementById("loginPage").style.display = "none";
      document.getElementById("app").style.display = "block";
      App.init();
    } else {
      App.toast("Sai thông tin đăng nhập! (admin/123)", "error");
    }
  },
  logout() {
    location.reload();
  },
};

// --- MODULE ỨNG DỤNG CHÍNH ---
const App = {
  products: JSON.parse(localStorage.getItem("fc_prods")) || [],
  batches: JSON.parse(localStorage.getItem("fc_batches")) || [],
  history: JSON.parse(localStorage.getItem("fc_hist")) || [],

  init() {
    this.renderAll();
    this.tab("dashboard");
  },

  tab(id) {
    document.querySelectorAll(".tab").forEach((t) => t.classList.add("hidden"));
    document.getElementById(id).classList.remove("hidden");
    document
      .querySelectorAll(".nav-btn")
      .forEach((b) => b.classList.remove("active"));
    document.getElementById("btn-" + id).classList.add("active");

    if (id === "dashboard") {
      this.checkExpiry();
      this.renderChart();
    }

    this.renderAll();
    lucide.createIcons();

    // Đóng sidebar trên mobile sau khi click tab
    if (window.innerWidth <= 1024) {
      document.getElementById("sidebar").classList.remove("active");
      document.getElementById("mobileOverlay").classList.remove("active");
    }
  },

  toast(m, type = "success") {
    UI.showToast(m, type);
  },

  // 1. DASHBOARD & CẢNH BÁO
  checkExpiry() {
    const container = document.getElementById("expiryAlerts");
    container.innerHTML = "";
    const today = new Date();
    let hasAlert = false;

    // Cảnh báo tồn kho thấp
    this.products.forEach((p) => {
      const total = this.batches
        .filter((b) => b.pId === p.id)
        .reduce((s, b) => s + b.qty, 0);
      if (total <= p.min) {
        hasAlert = true;
        container.innerHTML += `
          <div class="alert-card low-stock">
            <i data-lucide="trending-down"></i>
            <div>
              <h4>Sắp hết hàng: ${p.name}</h4>
              <p>Hiện có: <b>${total}</b> ${p.unit} (Mức tối thiểu: ${p.min})</p>
            </div>
          </div>`;
      }
    });

    // Cảnh báo hết hạn
    this.batches.forEach((b) => {
      const p = this.products.find((x) => x.id === b.pId);
      const diff = Math.ceil((new Date(b.exp) - today) / (1000 * 60 * 60 * 24));
      if (diff < 0 && b.qty > 0) {
        hasAlert = true;
        container.innerHTML += `
          <div class="alert-card danger"><i data-lucide="alert-octagon"></i>
            <div><h4>Quá hạn: ${p?.name} (Lô: ${b.batchNo})</h4><p>Tồn ${b.qty} ${p?.unit}. Quá hạn ${Math.abs(diff)} ngày!</p></div>
          </div>`;
      } else if (diff <= 7 && b.qty > 0) {
        hasAlert = true;
        container.innerHTML += `
          <div class="alert-card warning"><i data-lucide="alert-triangle"></i>
            <div><h4>Gần hết hạn: ${p?.name} (Lô: ${b.batchNo})</h4><p>Còn ${diff} ngày. Ưu tiên xuất ${b.qty} ${p?.unit} ngay!</p></div>
          </div>`;
      }
    });

    if (!hasAlert) {
      container.innerHTML = `<div class="alert-card success"><i data-lucide="check-circle"></i><div><h4>Kho hàng an toàn</h4><p>Mọi lô hàng và số lượng đang ở mức chuẩn.</p></div></div>`;
    }
  },

  // 2. QUẢN LÝ SẢN PHẨM
  addProduct() {
    const name = document.getElementById("pName").value;
    const unit = document.getElementById("pUnit").value;
    const min = document.getElementById("pMin").value;
    const category = document.getElementById("pCategory").value || "Khác";
    const supplier = document.getElementById("pSupplier").value || "N/A";

    if (!name || !unit)
      return this.toast("Tên và Đơn vị là bắt buộc!", "error");

    this.products.push({
      id: Date.now(),
      name,
      unit,
      min: parseInt(min || 0),
      category,
      supplier,
    });

    this.save();
    this.renderAll();
    this.toast("Đã thêm sản phẩm mới!");
    ["pName", "pUnit", "pMin", "pSupplier"].forEach(
      (id) => (document.getElementById(id).value = ""),
    );
  },

  deleteProduct(id) {
    if (
      confirm(
        "Xóa sản phẩm này sẽ mất toàn bộ lô hàng liên quan. Chắc chắn chứ?",
      )
    ) {
      this.products = this.products.filter((p) => p.id !== id);
      this.batches = this.batches.filter((b) => b.pId !== id);
      this.save();
      this.renderAll();
      this.toast("Đã xóa sản phẩm thành công!");
    }
  },

  // 3. NHẬP KHO (TẠO LÔ)
  addBatchRow() {
    const div = document.createElement("div");
    div.className = "form-grid card";
    div.style.marginTop = "10px";
    div.style.padding = "10px";
    div.style.background = "#f8fafc";
    div.style.border = "1px dashed #cbd5e1";

    const d = new Date();
    const autoBatch = `L${d.getFullYear()}${(d.getMonth() + 1).toString().padStart(2, "0")}${d.getDate().toString().padStart(2, "0")}-${Math.floor(Math.random() * 1000)}`;

    div.innerHTML = `
      <div><label>Mã lô</label><input type="text" class="bNo" value="${autoBatch}"></div>
      <div><label>Số lượng</label><input type="number" class="bQty" placeholder="0"></div>
      <div><label>Ngày sản xuất</label><input type="date" class="bMfg"></div>
      <div><label>Hạn sử dụng</label><input type="date" class="bExp"></div>
      <div><label>Vị trí kho</label><input type="text" class="bLoc" placeholder="VD: Kho A"></div>
      <button onclick="this.parentElement.remove()" class="btn-danger" style="height: 42px;"><i data-lucide="trash-2"></i></button>`;

    document.getElementById("multiBatch").appendChild(div);
    lucide.createIcons();
  },

  importMulti() {
    const pId = parseInt(document.getElementById("iProduct").value);
    const rows = document.querySelectorAll("#multiBatch .form-grid");
    const p = this.products.find((x) => x.id === pId);

    if (!pId || rows.length === 0)
      return this.toast("Chọn sản phẩm và thêm ít nhất 1 lô!", "error");

    let totalImported = 0;
    rows.forEach((row) => {
      const batchNo = row.querySelector(".bNo").value || `L-${Date.now()}`;
      const qty = parseInt(row.querySelector(".bQty").value);
      const mfg = row.querySelector(".bMfg").value || "N/A";
      const exp = row.querySelector(".bExp").value;
      const loc = row.querySelector(".bLoc").value || "Kho tổng";

      if (qty > 0 && exp) {
        this.batches.push({
          id: Date.now() + Math.random(),
          pId,
          batchNo,
          qty,
          mfg,
          exp,
          loc,
        });
        totalImported += qty;

        this.history.push({
          time: new Date().toLocaleString("vi-VN"),
          type: "Nhập Kho",
          detail: `Nhập [${p.name}]: +${qty} ${p.unit} (Lô: ${batchNo}, HSD: ${exp}, Vị trí: ${loc})`,
        });
      }
    });

    if (totalImported > 0) {
      this.save();
      this.renderAll();
      document.getElementById("multiBatch").innerHTML = "";
      this.toast(`Đã nhập kho ${totalImported} ${p.unit} ${p.name}`);
    } else {
      this.toast("Vui lòng điền HSD và Số lượng hợp lệ > 0", "error");
    }
  },

  // 4. XUẤT KHO (THUẬT TOÁN FEFO)
  export() {
    const pId = parseInt(document.getElementById("eProduct").value);
    const qtyInput = document.getElementById("eQty").value;
    let qtyNeed = parseInt(qtyInput);

    const p = this.products.find((x) => x.id === pId);
    if (!pId || !qtyNeed)
      return this.toast("Vui lòng nhập đủ thông tin!", "error");

    const pBatches = this.batches
      .filter((b) => b.pId === pId && b.qty > 0)
      .sort((a, b) => new Date(a.exp) - new Date(b.exp)); // Gần hạn xuất trước

    const totalAvailable = pBatches.reduce((s, b) => s + b.qty, 0);
    if (qtyNeed > totalAvailable)
      return this.toast(
        `Không đủ hàng! Kho chỉ còn ${totalAvailable} ${p.unit}`,
        "error",
      );

    let exportDetailsArr = [];

    for (let b of pBatches) {
      if (qtyNeed <= 0) break;
      let qtyTaken = 0;

      if (b.qty <= qtyNeed) {
        qtyTaken = b.qty;
        qtyNeed -= b.qty;
        b.qty = 0;
      } else {
        qtyTaken = qtyNeed;
        b.qty -= qtyNeed;
        qtyNeed = 0;
      }
      exportDetailsArr.push(`${qtyTaken} ${p.unit} từ Lô [${b.batchNo}]`);
    }

    this.batches = this.batches.filter((b) => b.qty > 0);

    this.history.push({
      time: new Date().toLocaleString("vi-VN"),
      type: "Xuất Kho",
      detail: `Xuất [${p.name}]: ${qtyInput} ${p.unit}. Chi tiết FEFO: ${exportDetailsArr.join(", ")}`,
    });

    this.save();
    this.renderAll();
    this.toast("Xuất kho thành công theo chuẩn FEFO!");
    document.getElementById("eQty").value = "";
  },

  // 5. RENDER CHUNG
  renderAll() {
    const opts = this.products
      .map((p) => `<option value="${p.id}">${p.name}</option>`)
      .join("");
    document.getElementById("iProduct").innerHTML = document.getElementById(
      "eProduct",
    ).innerHTML = opts;

    // Bảng Sản Phẩm
    const sProd =
      document.getElementById("searchProduct")?.value.toLowerCase() || "";
    document.getElementById("productTable").innerHTML = this.products
      .filter((p) => p.name.toLowerCase().includes(sProd))
      .map(
        (p) => `
        <tr>
          <td><b>${p.name}</b></td>
          <td><span class="badge" style="background:#e2e8f0; color:#475569">${p.category}</span></td>
          <td>${p.supplier}</td>
          <td>${p.unit}</td>
          <td>${p.min}</td>
          <td><button onclick="App.deleteProduct(${p.id})" class="btn-icon btn-danger"><i data-lucide="trash"></i></button></td>
        </tr>`,
      )
      .join("");

    // Bảng Lô Hàng
    const sBatch =
      document.getElementById("searchBatch")?.value.toLowerCase() || "";
    const fStatus = document.getElementById("filterStatus")?.value || "all";
    const today = new Date();

    document.getElementById("batchTable").innerHTML = this.batches
      .filter((b) => {
        const p = this.products.find((x) => x.id === b.pId);
        const matchStr = (p?.name + " " + b.batchNo)
          .toLowerCase()
          .includes(sBatch);
        const diff = (new Date(b.exp) - today) / (1000 * 60 * 60 * 24);
        if (fStatus === "expired") return matchStr && diff < 0;
        if (fStatus === "expiring") return matchStr && diff >= 0 && diff <= 7;
        if (fStatus === "safe") return matchStr && diff > 7;
        return matchStr;
      })
      .map((b) => {
        const p = this.products.find((x) => x.id === b.pId);
        const diff = Math.ceil(
          (new Date(b.exp) - today) / (1000 * 60 * 60 * 24),
        );
        const cls = diff < 0 ? "expired" : diff < 7 ? "expiring" : "";
        return `
          <tr class="${cls}">
            <td><b>${b.batchNo}</b></td>
            <td>${p?.name || "N/A"}</td>
            <td>${b.loc}</td>
            <td><b>${b.qty}</b> ${p?.unit}</td>
            <td><small>${b.mfg}</small></td>
            <td><b>${b.exp}</b></td>
            <td><span class="badge" style="background: ${diff < 0 ? "var(--danger)" : diff < 7 ? "var(--warning)" : "var(--success)"}; color: white;">
              ${diff < 0 ? "Hết hạn" : diff < 7 ? "Sắp hết" : "An toàn"}
            </span></td>
          </tr>`;
      })
      .join("");

    // Bảng Lịch sử
    document.getElementById("historyTable").innerHTML = this.history
      .slice(-100)
      .reverse()
      .map(
        (h) => `
        <tr>
          <td style="white-space: nowrap"><small>${h.time}</small></td>
          <td><span class="badge" style="background: ${h.type === "Nhập Kho" ? "var(--success)" : "var(--warning)"}; color:white">${h.type}</span></td>
          <td>${h.detail}</td>
        </tr>`,
      )
      .join("");

    lucide.createIcons();
  },

  renderChart() {
    const ctx = document.getElementById("chartBar").getContext("2d");
    if (window.myChart) window.myChart.destroy();

    window.myChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: this.products.map((p) => p.name),
        datasets: [
          {
            label: "Tổng Tồn Kho (Tất cả các lô)",
            data: this.products.map((p) =>
              this.batches
                .filter((b) => b.pId === p.id)
                .reduce((s, b) => s + b.qty, 0),
            ),
            backgroundColor: "#3b82f6",
            borderRadius: 4,
          },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false },
    });
  },

  save() {
    localStorage.setItem("fc_prods", JSON.stringify(this.products));
    localStorage.setItem("fc_batches", JSON.stringify(this.batches));
    localStorage.setItem("fc_hist", JSON.stringify(this.history));
  },
};
