function absensiApp() {
  const runtimeConfig = window.__ABSSENSI_CONFIG__ || {};
  const STATUS_ORDER = ["Hadir", "Izin", "Sakit", "Tidak Hadir"];
  const USIA_OPTIONS = ["GP", "3M"];
  const ATTENDANCE_ONLY_ROLES = ["petugas_laki", "petugas_perempuan"];
  const GROUP_BOUND_ROLES = [
    "admin_kelompok",
    "admin_laki",
    "admin_perempuan",
    ...ATTENDANCE_ONLY_ROLES,
  ];
  const DESA_BOUND_ROLES = ["admin_generus", "admin_desa"];
  const VALID_ROLES = ["admin", ...GROUP_BOUND_ROLES, ...DESA_BOUND_ROLES];
  const ROLE_GENDER = {
    admin_laki: "Laki-laki",
    petugas_laki: "Laki-laki",
    admin_perempuan: "Perempuan",
    petugas_perempuan: "Perempuan",
  };
  const ROLE_LABELS = {
    admin: "Super Admin",
    admin_kelompok: "Admin Kelompok",
    admin_generus: "Admin Generus",
    admin_laki: "Admin Laki-laki",
    admin_perempuan: "Admin Perempuan",
    petugas_laki: "Petugas Absensi Laki-laki",
    petugas_perempuan: "Petugas Absensi Perempuan",
    admin_desa: "Admin Desa",
  };
  const MATERI_MANAGER_ROLES = [
    "admin",
    "admin_kelompok",
    "admin_desa",
    "admin_generus",
  ];
  const SCOPE_ALL = "all";
  const SCOPE_GENERUS = "generus";
  const VALID_SCOPES = [SCOPE_ALL, SCOPE_GENERUS];
  const createEmptyUser = () => ({
    email: "",
    role: "",
    displayName: "",
    kelompok: "",
    desa: "",
    scope: SCOPE_ALL,
  });
  const app = {
    isLoggedIn: false,
    currentUser: createEmptyUser(),
    loginInput: { email: "", password: "" },
    installPrompt: null,
    isAppInstalled: false,
    kelompok: "Umum",
    loadingAction: "",
    authUserId: "",
    authSessionTask: null,
    authSubscription: null,
    authInitialized: false,

    supabaseClient: null,
    isSupabaseConnected: true,
    showConfigModal: false,
    configSupabaseUrl:
      runtimeConfig.supabaseUrl || localStorage.getItem("supabase_url") || "",
    configSupabaseKey:
      runtimeConfig.supabaseAnonKey ||
      localStorage.getItem("supabase_key") ||
      "",

    records: [],
    materi: { quran: "", hadits: "", nasehat: "" },
    jenisSambung:
      localStorage.getItem("jenis_sambung") || "Pengajian Rutin",
    selectedDate: new Date().toLocaleDateString("sv-SE"),
    isLoadingAttendance: false,

    activeTab: "single",
    genderFilter: "all",
    statusFilter: "all",
    searchQuery: "",
    selectedIds: [],
    bulkTableStatus: "",
    groupFilter: "",
    showInputModal: false,
    showSessionModal: false,
    showMoreMenu: false,
    showRoleInfo: false,
    showMateriPreview: false,

    formSingle: {
      name: "",
      gender: "Laki-laki",
      status: "Hadir",
      kategori_usia: "",
    },
    bulkText: "",
    bulkItems: [],
    statusSort: "none",
    usiaOptions: USIA_OPTIONS,
    kelompokOptions: [],

    initApp() {
      this.initInstallPrompt();
      this.initSupabase();
    },

    saveJenisSambung() {
      localStorage.setItem("jenis_sambung", this.jenisSambung.trim());
    },

    initInstallPrompt() {
      this.isAppInstalled =
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true;

      window.addEventListener("beforeinstallprompt", (event) => {
        event.preventDefault();
        this.installPrompt = event;
      });

      window.addEventListener("appinstalled", () => {
        this.isAppInstalled = true;
        this.installPrompt = null;
      });
    },

    async installApp() {
      if (this.isAppInstalled) return;

      if (this.installPrompt) {
        const prompt = this.installPrompt;
        this.installPrompt = null;
        await prompt.prompt();
        const { outcome } = await prompt.userChoice;
        if (outcome === "accepted") this.isAppInstalled = true;
        return;
      }

      Swal.fire({
        icon: "info",
        title: "Install Aplikasi (PWA)",
        html: `
          <div class="text-left text-sm space-y-2">
            <p>Untuk menginstall aplikasi ini di perangkat Anda:</p>
            <div class="bg-gray-50 p-3 rounded-lg border border-gray-200 mt-2">
              <p class="font-semibold text-blue-700">Android / Chrome:</p>
              <p class="text-gray-600">Ketuk menu titik tiga <b>(⋮)</b> di pojok kanan atas, lalu pilih <b>"Tambahkan ke Layar Utama"</b> atau <b>"Install Aplikasi"</b>.</p>
            </div>
            <div class="bg-gray-50 p-3 rounded-lg border border-gray-200">
              <p class="font-semibold text-blue-700">iOS / Safari:</p>
              <p class="text-gray-600">Ketuk tombol Bagikan <b>(Share)</b> di bagian bawah browser, lalu pilih <b>"Tambah ke Layar Utama"</b>.</p>
            </div>
          </div>
        `,
        confirmButtonColor: "#2563eb",
      });
    },

    initSupabase() {
      if (this.authSubscription) {
        this.authSubscription.unsubscribe();
        this.authSubscription = null;
      }

      if (this.configSupabaseUrl && this.configSupabaseKey && window.supabase) {
        try {
          this.supabaseClient = window.supabase.createClient(
            this.configSupabaseUrl,
            this.configSupabaseKey,
          );
          this.isSupabaseConnected = true;
          this.authUserId = "";
          this.authSessionTask = null;
          this.currentUser = createEmptyUser();
          this.isLoggedIn = false;
          this.records = [];
          this.materi = { quran: "", hadits: "", nasehat: "" };
          this.kelompok = "Umum";
          const { data } = this.supabaseClient.auth.onAuthStateChange(
            (_event, session) => {
              window.setTimeout(async () => {
                try {
                  await this.handleAuthSession(session);
                } catch (error) {
                  console.error("Supabase Auth State Error:", error);
                } finally {
                  this.authInitialized = true;
                }
              }, 0);
            },
          );
          this.authSubscription = data.subscription;
        } catch (e) {
          console.error("Supabase Init Error:", e);
          this.supabaseClient = null;
          this.isSupabaseConnected = false;
          this.loadLocalFallback();
        }
      } else {
        this.isSupabaseConnected = false;
        this.loadLocalFallback();
      }
    },

    saveSupabaseConfig() {
      localStorage.setItem("supabase_url", this.configSupabaseUrl.trim());
      localStorage.setItem("supabase_key", this.configSupabaseKey.trim());
      this.showConfigModal = false;
      this.initSupabase();

      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Konfigurasi Supabase disimpan!",
        showConfirmButton: false,
        timer: 1500,
      });
    },

    loadLocalFallback() {
      this.authInitialized = true;
      try {
        const saved = localStorage.getItem("attendance_records_v3");
        if (saved) this.records = JSON.parse(saved);
        const savedMateri = localStorage.getItem("materi_v3");
        if (savedMateri) this.materi = JSON.parse(savedMateri);
      } catch (e) {
        this.records = [];
      }
    },

    saveLocalFallback() {
      if (this.isSupabaseConnected) return;
      localStorage.setItem(
        "attendance_records_v3",
        JSON.stringify(this.records),
      );
      localStorage.setItem("materi_v3", JSON.stringify(this.materi));
    },

    async fetchDataFromSupabase() {
      if (!this.supabaseClient) return;

      this.isLoadingAttendance = true;
      try {
        let query = this.supabaseClient
          .from("attendance")
          .select("*")
          .order("created_at", { ascending: true });

        if (this.isGenerusScoped())
          query = query.not("kategori_usia", "is", null);

        const { data: attData, error: attErr } = await query;

        if (attErr) throw attErr;
        if (attData) {
          this.records = attData;
          localStorage.setItem(
            "attendance_records_v3",
            JSON.stringify(attData),
          );
        }

        if (!this.isAttendanceOnlyRole()) await this.loadGroupMateri();
      } catch (e) {
        console.error("Supabase data fetch error:", e);
        this.showSupabaseError(e);
      } finally {
        this.isLoadingAttendance = false;
      }
    },

    showSupabaseError(error) {
      Swal.fire({
        icon: "error",
        title: "Operasi Supabase gagal",
        text:
          error?.message || "Terjadi kesalahan saat mengakses data Supabase.",
        confirmButtonColor: "#2563eb",
      });
    },

    async runButtonAction(action, callback) {
      if (this.loadingAction) return;
      this.loadingAction = action;
      try {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        return await callback();
      } catch (error) {
        console.error(`Action "${action}" failed:`, error);
        this.showSupabaseError(error);
      } finally {
        this.loadingAction = "";
      }
    },

    isGroupBoundRole(role = this.currentUser.role) {
      return GROUP_BOUND_ROLES.includes(role);
    },

    getCurrentGroup() {
      return this.isGroupBoundRole()
        ? this.currentUser.kelompok
        : this.kelompok.trim();
    },

    async loadGroupMateri() {
      const group = this.getCurrentGroup();
      if (!this.supabaseClient || !group) {
        this.materi = { quran: "", hadits: "", nasehat: "" };
        return;
      }

      const { data: matData, error: matErr } = await this.supabaseClient
        .from("materi")
        .select("*")
        .eq("id", 1)
        .eq("kelompok", group)
        .maybeSingle();

      if (matErr) {
        this.showSupabaseError(matErr);
        return;
      }

      this.materi = {
        quran: matData?.quran || "",
        hadits: matData?.hadits || "",
        nasehat: matData?.nasehat || "",
      };
    },

    canManageMateri() {
      return MATERI_MANAGER_ROLES.includes(this.currentUser.role);
    },

    canExportPdf() {
      const { role, kelompok } = this.currentUser;

      if (role === "admin") return true;
      if (role === "admin_kelompok") return Boolean(kelompok);

      return this.isDesaBoundRole(role);
    },

    getRoleBadge() {
      const roleLabel = ROLE_LABELS[this.currentUser.role] || "";
      const isGenerusKelompokAdmin = this.currentUser.scope === SCOPE_GENERUS;

      return roleLabel && isGenerusKelompokAdmin
        ? `${roleLabel} (Generus)`
        : roleLabel;
    },

    canUserModify(
      targetGender,
      targetGroup = this.currentUser.kelompok,
      kategoriUsia = null,
    ) {
      const { role, kelompok } = this.currentUser;

      if (role === "admin") return true;
      if (this.isAttendanceOnlyRole(role)) return false;
      if (this.isDesaBoundRole(role)) {
        const isGroupInDesa = this.kelompokOptions.includes(
          targetGroup || this.kelompok,
        );
        return role === "admin_desa"
          ? isGroupInDesa
          : Boolean(kategoriUsia) && isGroupInDesa;
      }
      if (!kelompok || targetGroup !== kelompok) return false;
      if (!this.isRecordInScope(kategoriUsia)) return false;
      if (role === "admin_kelompok") return true;
      if (role === "admin_laki") return targetGender === "Laki-laki";
      if (role === "admin_perempuan") return targetGender === "Perempuan";

      return false;
    },

    get filteredRecords() {
      const gender = this.getLockedGender() || this.genderFilter;
      const query = this.searchQuery.trim().toLowerCase();

      const filtered = this.records.filter((r) => {
        if (gender !== "all" && r.gender !== gender) return false;
        if (this.groupFilter && r.kelompok !== this.groupFilter) return false;
        if (this.statusFilter !== "all" && r.status !== this.statusFilter)
          return false;
        if (query && !r.name.toLowerCase().includes(query)) return false;
        return true;
      });

      return this.sortByStatus(filtered);
    },

    get stats() {
      const gender = this.getLockedGender() || this.genderFilter;
      const base = this.records.filter((r) => {
        if (gender !== "all" && r.gender !== gender) return false;
        if (this.groupFilter && r.kelompok !== this.groupFilter) return false;
        return true;
      });

      const calc = (status = null) => {
        const list = status ? base.filter((r) => r.status === status) : base;
        return {
          total: list.length,
          l: list.filter((r) => r.gender === "Laki-laki").length,
          p: list.filter((r) => r.gender === "Perempuan").length,
        };
      };

      const tot = calc();
      const hdr = calc("Hadir");
      const thdr = calc("Tidak Hadir");
      const izn = calc("Izin");
      const skt = calc("Sakit");
      const percentage = (count) =>
        tot.total ? Math.round((count / tot.total) * 100) : 0;

      return {
        total: tot.total,
        totalL: tot.l,
        totalP: tot.p,
        hadir: hdr.total,
        hadirPercent: percentage(hdr.total),
        hadirL: hdr.l,
        hadirP: hdr.p,
        tidakHadir: thdr.total,
        tidakHadirPercent: percentage(thdr.total),
        tidakHadirL: thdr.l,
        tidakHadirP: thdr.p,
        izin: izn.total,
        izinPercent: percentage(izn.total),
        izinL: izn.l,
        izinP: izn.p,
        sakit: skt.total,
        sakitPercent: percentage(skt.total),
        sakitL: skt.l,
        sakitP: skt.p,
      };
    },

    setStatusFilter(status) {
      this.statusFilter =
        this.statusFilter === status && status !== "all" ? "all" : status;
      this.selectedIds = [];
    },

    resetFilters() {
      this.searchQuery = "";
      this.statusFilter = "all";
      this.genderFilter = this.getLockedGender() || "all";
      this.groupFilter = "";
      this.selectedIds = [];
    },

    openInputModal(tab = "single") {
      this.activeTab = tab;
      this.showInputModal = true;
      this.showMoreMenu = false;
    },

    closeInputModal() {
      this.showInputModal = false;
    },

    getStatusPillClass(currentStatus, targetStatus) {
      const isActive = currentStatus === targetStatus;
      if (!isActive) {
        return "bg-white text-slate-600 hover:bg-slate-50 border-slate-200";
      }
      if (targetStatus === "Hadir")
        return "bg-emerald-600 text-white border-emerald-600";
      if (targetStatus === "Tidak Hadir")
        return "bg-rose-600 text-white border-rose-600";
      if (targetStatus === "Izin")
        return "bg-amber-500 text-white border-amber-500";
      if (targetStatus === "Sakit")
        return "bg-purple-600 text-white border-purple-600";
      return "bg-slate-700 text-white border-slate-700";
    },

    getStatusBadgeClass(status) {
      if (status === "Hadir") return "bg-green-100 text-green-800";
      if (status === "Tidak Hadir") return "bg-red-100 text-red-800";
      if (status === "Izin") return "bg-yellow-100 text-yellow-800";
      if (status === "Sakit") return "bg-purple-100 text-purple-800";
      return "bg-gray-100 text-gray-800";
    },

    capitalize(str) {
      return str.toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase());
    },

    escapeHtml(value) {
      return String(value ?? "").replace(
        /[&<>"']/g,
        (char) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[char],
      );
    },

    get currentDateDisplay() {
      if (!this.selectedDate) return "-";

      return new Date(`${this.selectedDate}T00:00:00`).toLocaleDateString(
        "id-ID",
        {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        },
      );
    },

    sortByStatus(list) {
      if (this.statusSort === "none") return list;

      const direction = this.statusSort === "asc" ? 1 : -1;

      return [...list].sort(
        (a, b) =>
          direction *
          (STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)),
      );
    },

    toggleStatusSort() {
      const cycle = { none: "asc", asc: "desc", desc: "none" };
      this.statusSort = cycle[this.statusSort];
    },

    isValidRole(role) {
      return VALID_ROLES.includes(role);
    },

    isScopeAllowedForRole(role, scope) {
      return scope === SCOPE_ALL || this.isGroupBoundRole(role);
    },

    isGenerusScoped() {
      return (
        this.currentUser.role === "admin_generus" ||
        this.currentUser.scope === SCOPE_GENERUS
      );
    },

    isRecordInScope(kategoriUsia) {
      return !this.isGenerusScoped() || Boolean(kategoriUsia);
    },

    isValidScope(scope) {
      return VALID_SCOPES.includes(scope);
    },

    isAttendanceOnlyRole(role = this.currentUser.role) {
      return ATTENDANCE_ONLY_ROLES.includes(role);
    },

    getLockedGender(role = this.currentUser.role) {
      return ROLE_GENDER[role] || null;
    },

    canSetUsia() {
      return Boolean(this.currentUser.role) && !this.isAttendanceOnlyRole();
    },

    canViewGender(gender) {
      const locked = this.getLockedGender();
      return !locked || locked === gender;
    },

    canSetStatus(
      targetGender,
      targetGroup = this.currentUser.kelompok,
      kategoriUsia = null,
    ) {
      if (!this.isAttendanceOnlyRole()) {
        return this.canUserModify(targetGender, targetGroup, kategoriUsia);
      }

      const { kelompok } = this.currentUser;

      return (
        Boolean(kelompok) &&
        targetGroup === kelompok &&
        this.getLockedGender() === targetGender
      );
    },

    isDesaBoundRole(role = this.currentUser.role) {
      return DESA_BOUND_ROLES.includes(role);
    },

    createEmptyUser() {
      return createEmptyUser();
    },

    async loadDesaKelompok() {
      const { data, error } = await this.supabaseClient
        .from("kelompok_desa")
        .select("kelompok")
        .eq("desa", this.currentUser.desa)
        .order("kelompok");

      if (error) throw error;

      this.kelompokOptions = data.map((row) => row.kelompok);
      this.kelompok = this.kelompokOptions[0] ?? "";
    },

    canFilterByGroup() {
      return this.isDesaBoundRole();
    },
  };

  Object.assign(
    app,
    window.absensiLoginMethods,
    window.absensiCrudMethods,
    window.absensiExportMethods,
  );
  return app;
}
