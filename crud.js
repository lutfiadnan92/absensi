window.absensiCrudMethods = {
  async saveSingleAttendance() {
    const nameVal = this.capitalize(this.formSingle.name.trim());

    if (!nameVal) return;

    const kategoriUsia = this.canSetUsia()
      ? this.formSingle.kategori_usia || null
      : null;

    if (this.isGenerusScoped() && !kategoriUsia) {
      Swal.fire(
        "Kategori usia wajib diisi",
        "Pilih kategori usia generus.",
        "warning",
      );
      return;
    }

    if (!this.canUserModify(this.formSingle.gender, undefined, kategoriUsia)) {
      Swal.fire(
        "Akses Ditolak",
        `Anda tidak memiliki hak untuk menambah data ${this.formSingle.gender}!`,
        "error",
      );
      return;
    }

    const group = this.getCurrentGroup();

    if (!group) {
      Swal.fire(
        "Kelompok wajib diisi",
        "Isi kelompok sebelum menyimpan data.",
        "warning",
      );
      return;
    }

    const isExist = this.records.some(
      (r) =>
        r.name.toLowerCase() === nameVal.toLowerCase() && r.kelompok === group,
    );

    if (isExist) {
      Swal.fire(
        "Nama Duplikat",
        `Nama "${nameVal}" sudah terdaftar!`,
        "warning",
      );
      return;
    }

    const timeStr =
      this.formSingle.status === "Hadir"
        ? new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "-";

    const newRecord = {
      name: nameVal,
      gender: this.formSingle.gender,
      status: this.formSingle.status,
      time: timeStr,
      source: "single",
      kelompok: group,
      kategori_usia: kategoriUsia,
    };

    if (this.isSupabaseConnected) {
      const { data, error } = await this.supabaseClient
        .from("attendance")
        .insert([newRecord])
        .select();

      if (error) return this.showSupabaseError(error);

      if (!data?.length)
        return this.showSupabaseError(
          new Error("Supabase tidak mengembalikan data absensi."),
        );

      this.records.push(data[0]);
    } else {
      newRecord.id = crypto.randomUUID();
      this.records.push(newRecord);
      this.saveLocalFallback();
    }

    this.formSingle.name = "";
    this.closeInputModal();

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Data disimpan!",
      showConfirmButton: false,
      timer: 1500,
    });
  },
  generateBulkChecklist() {
    const text = this.bulkText.trim();

    if (!text) {
      Swal.fire({
        icon: "warning",
        title: "Teks Kosong",
        text: "Silakan masukkan daftar nama terlebih dahulu!",
        confirmButtonColor: "#2563eb",
      });
      return;
    }

    const defaultGender =
      this.currentUser.role === "admin_perempuan"
        ? "Perempuan"
        : this.formSingle.gender;
    const names = text
      .split("\n")
      .map((n) => n.trim())
      .filter((n) => n.length > 0);
    const duplicates = this.findBulkDuplicateNames(
      names,
      this.getCurrentGroup(),
    );

    if (duplicates.length > 0) {
      this.bulkItems = [];
      Swal.fire(
        "Nama Duplikat",
        `Nama berikut sudah terdaftar atau tercantum lebih dari sekali: ${duplicates.join(", ")}`,
        "warning",
      );
      return;
    }

    this.bulkItems = names.map((n) => ({
      name: this.capitalize(n),
      gender: defaultGender,
      status: "Hadir",
      kategori_usia: this.canSetUsia() ? this.formSingle.kategori_usia : "",
    }));
  },
  findBulkDuplicateNames(names, group) {
    const existingNames = new Set(
      this.records
        .filter((record) => record.kelompok === group)
        .map((record) => record.name.trim().toLowerCase()),
    );
    const seenNames = new Set();
    const duplicates = new Set();

    names.forEach((name) => {
      const normalizedName = name.trim().toLowerCase();
      if (existingNames.has(normalizedName) || seenNames.has(normalizedName)) {
        duplicates.add(this.capitalize(name.trim()));
      }
      seenNames.add(normalizedName);
    });

    return [...duplicates];
  },
  setAllBulkStatus(st) {
    this.bulkItems.forEach((i) => (i.status = st));
  },
  setAllBulkGender(gn) {
    if (["admin", "admin_kelompok"].includes(this.currentUser.role)) {
      this.bulkItems.forEach((i) => (i.gender = gn));
    }
  },
  async saveBulkAttendance() {
    if (this.bulkItems.length === 0) return;

    if (
      this.isGenerusScoped() &&
      this.bulkItems.some((i) => !i.kategori_usia)
    ) {
      Swal.fire(
        "Kategori usia wajib diisi",
        "Lengkapi kategori usia semua nama.",
        "warning",
      );
      return;
    }

    const validItems = this.bulkItems.filter((i) =>
      this.canUserModify(i.gender, undefined, i.kategori_usia),
    );

    if (validItems.length === 0) {
      Swal.fire(
        "Akses Ditolak",
        "Item yang Anda pilih tidak sesuai dengan hak akses gender Anda!",
        "error",
      );
      return;
    }

    const group = this.getCurrentGroup();

    if (!group) {
      Swal.fire(
        "Kelompok wajib diisi",
        "Isi kelompok sebelum menyimpan data.",
        "warning",
      );
      return;
    }

    const duplicates = this.findBulkDuplicateNames(
      validItems.map((item) => item.name),
      group,
    );

    if (duplicates.length > 0) {
      Swal.fire(
        "Nama Duplikat",
        `Nama berikut sudah terdaftar atau tercantum lebih dari sekali: ${duplicates.join(", ")}`,
        "warning",
      );
      return;
    }

    const toInsert = validItems.map((item) => ({
      name: item.name,
      gender: item.gender,
      status: item.status,
      time: "-",
      source: "bulk",
      kelompok: group,
      kategori_usia: item.kategori_usia || null,
    }));

    if (this.isSupabaseConnected) {
      const { data, error } = await this.supabaseClient
        .from("attendance")
        .insert(toInsert)
        .select();

      if (error) return this.showSupabaseError(error);

      if (!data)
        return this.showSupabaseError(
          new Error("Supabase tidak mengembalikan data absensi."),
        );

      this.records.push(...data);
    } else {
      toInsert.forEach((item, idx) => {
        item.id = crypto.randomUUID();
        this.records.push(item);
      });
      this.saveLocalFallback();
    }

    this.bulkText = "";
    this.bulkItems = [];
    this.closeInputModal();

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: `${toInsert.length} data massal disimpan!`,
      showConfirmButton: false,
      timer: 2000,
    });
  },
  async saveMateri() {
    if (!this.canManageMateri()) {
      Swal.fire(
        "Akses Ditolak",
        "Anda tidak memiliki izin untuk menyimpan materi.",
        "error",
      );
      return;
    }

    const group = this.getCurrentGroup();

    if (!group) {
      Swal.fire(
        "Kelompok wajib diisi",
        "Isi kelompok sebelum menyimpan materi.",
        "warning",
      );
      return;
    }

    if (this.isSupabaseConnected) {
      const { error } = await this.supabaseClient.from("materi").upsert(
        {
          id: 1,
          kelompok: group,
          quran: this.materi.quran.trim(),
          hadits: this.materi.hadits.trim(),
          nasehat: this.materi.nasehat.trim(),
          updated_at: new Date(),
        },
        { onConflict: "id,kelompok" },
      );

      if (error) return this.showSupabaseError(error);
    } else {
      this.saveLocalFallback();
    }

    this.closeInputModal();

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Data Materi disimpan!",
      showConfirmButton: false,
      timer: 1500,
    });
  },
  async editRecord(record) {
    if (
      !this.canUserModify(record.gender, record.kelompok, record.kategori_usia)
    ) {
      Swal.fire(
        "Akses Ditolak",
        `Anda tidak diizinkan mengubah data ${record.gender}!`,
        "error",
      );
      return;
    }

    const result = await Swal.fire({
      title: "Edit Data Kehadiran",
      html: `
          <div class="text-left mb-3">
            <label class="block font-semibold text-gray-700 mb-1">Nama Lengkap</label>
            <input
              id="swal-edit-name"
              class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              value="${this.escapeHtml(record.name)}"
            >
          </div>
          <div class="text-left mb-2">
            <label class="block font-semibold text-gray-700 mb-1">Jenis Kelamin</label>
            <select id="swal-edit-gender" class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-white">
                <option value="Laki-laki" ${record.gender === "Laki-laki" ? "selected" : ""}>Laki-laki</option>
                <option value="Perempuan" ${record.gender === "Perempuan" ? "selected" : ""}>Perempuan</option>
            </select>
          </div>
          <div class="text-left mb-2">
            <label class="block font-semibold text-gray-700 mb-1">Status Kehadiran</label>
            <select
              id="swal-edit-status"
              class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-white"
            >
              <option value="Hadir" ${record.status === "Hadir" ? "selected" : ""}>Hadir</option>
              <option value="Tidak Hadir" ${record.status === "Tidak Hadir" ? "selected" : ""}>Tidak Hadir</option>
              <option value="Izin" ${record.status === "Izin" ? "selected" : ""}>Izin</option>
              <option value="Sakit" ${record.status === "Sakit" ? "selected" : ""}>Sakit</option>
            </select>
          </div>
          ${
            this.canSetUsia()
              ? `<div class="text-left mb-2">
                  <label class="block font-semibold text-gray-700 mb-1">Kategori Usia</label>
                  <select id="swal-edit-usia" class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-white">
                    ${this.isGenerusScoped() ? "" : `<option value="">Bukan generus</option>`}
                    ${this.usiaOptions
                      .map(
                        (u) =>
                          `<option value="${this.escapeHtml(u)}" ${record.kategori_usia === u ? "selected" : ""}>${this.escapeHtml(u)}</option>`,
                      )
                      .join("")}
                  </select>
                </div>`
              : ""
          }
        `,
      showCancelButton: true,
      confirmButtonText: "Simpan",
      cancelButtonText: "Batal",
      confirmButtonColor: "#2563eb",
      preConfirm: () => {
        const newName = this.capitalize(
          document.getElementById("swal-edit-name").value.trim(),
        );
        const newGender = document.getElementById("swal-edit-gender").value;
        const newStatus = document.getElementById("swal-edit-status").value;
        const newUsia = this.canSetUsia()
          ? document.getElementById("swal-edit-usia").value || null
          : record.kategori_usia;

        if (!newName) {
          Swal.showValidationMessage("Nama wajib diisi");
          return false;
        }

        if (this.isGenerusScoped() && !newUsia) {
          Swal.showValidationMessage("Kategori usia wajib diisi");
          return false;
        }

        if (!this.canUserModify(newGender, record.kelompok, newUsia)) {
          Swal.showValidationMessage(
            `Anda tidak memiliki hak untuk mengubah gender menjadi ${newGender}.`,
          );
          return false;
        }

        const duplicate = this.records.some(
          (item) =>
            String(item.id) !== String(record.id) &&
            item.kelompok === record.kelompok &&
            item.name.trim().toLocaleLowerCase() ===
              newName.toLocaleLowerCase(),
        );

        if (duplicate) {
          Swal.showValidationMessage(
            `Nama "${newName}" sudah terdaftar dalam kelompok ini.`,
          );
          return false;
        }

        return { newName, newGender, newStatus, newUsia };
      },
    });

    if (!result.isConfirmed) return;

    const { newName, newGender, newStatus, newUsia } = result.value;
    const timeStr =
      newStatus === "Hadir" && record.source === "single" && record.time === "-"
        ? new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : newStatus === "Hadir" && record.source === "single"
          ? record.time
          : "-";

    if (this.isSupabaseConnected) {
      const { data, error } = await this.supabaseClient
        .from("attendance")
        .update({
          name: newName,
          gender: newGender,
          status: newStatus,
          time: timeStr,
          kategori_usia: newUsia,
        })
        .eq("id", record.id)
        .select("id");

      if (error) return this.showSupabaseError(error);
      if (!data?.length) {
        return this.showSupabaseError(
          new Error("Data tidak dapat diubah oleh role akun ini."),
        );
      }
    }

    record.name = newName;
    record.gender = newGender;
    record.status = newStatus;
    record.time = timeStr;
    record.kategori_usia = newUsia;

    this.saveLocalFallback();
    Swal.fire("Berhasil", "Data diperbarui!", "success");
  },
  async deleteRecord(record) {
    if (
      !this.canUserModify(record.gender, record.kelompok, record.kategori_usia)
    ) {
      Swal.fire(
        "Akses Ditolak",
        `Anda tidak diizinkan menghapus data ${record.gender}!`,
        "error",
      );

      return;
    }

    const result = await Swal.fire({
      title: "Hapus data ini?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      confirmButtonText: "Ya, hapus!",
    });

    if (!result.isConfirmed) return;

    if (this.isSupabaseConnected) {
      const { data: deletedRows, error } = await this.supabaseClient
        .from("attendance")
        .delete()
        .eq("id", record.id)
        .select("id");

      if (error) return this.showSupabaseError(error);

      if (!deletedRows?.some((row) => String(row.id) === String(record.id))) {
        await this.fetchDataFromSupabase();

        Swal.fire(
          "Data tidak terhapus",
          "Supabase tidak mengonfirmasi penghapusan data ini.",
          "warning",
        );

        return;
      }
    }

    this.records = this.records.filter(
      (r) => String(r.id) !== String(record.id),
    );
    this.selectedIds = this.selectedIds.filter(
      (id) => String(id) !== String(record.id),
    );
    this.saveLocalFallback();
    Swal.fire("Terhapus!", "Data berhasil dihapus.", "success");
  },
  toggleSelectAll(e) {
    if (e.target.checked) {
      this.selectedIds = this.filteredRecords.map((r) => r.id);
    } else {
      this.selectedIds = [];
    }
  },
  setGenderFilter(filter) {
    this.genderFilter = this.getLockedGender() || filter;
    this.selectedIds = [];
  },
  isAllSelected() {
    return (
      this.filteredRecords.length > 0 &&
      this.selectedIds.length === this.filteredRecords.length
    );
  },
  async applyTableBulkStatus() {
    if (!this.bulkTableStatus || this.selectedIds.length === 0) return;

    const recordsToUpdate = this.records.filter(
      (record) =>
        this.selectedIds.includes(record.id) &&
        this.canSetStatus(record.gender, record.kelompok, record.kategori_usia),
    );

    for (const record of recordsToUpdate) {
      const updatedTime = this.resolveAttendanceTime(
        record,
        this.bulkTableStatus,
      );

      if (this.isSupabaseConnected) {
        const { data, error } = await this.supabaseClient
          .from("attendance")
          .update({
            status: this.bulkTableStatus,
            time: updatedTime,
          })
          .eq("id", record.id)
          .select("id");

        if (error) return this.showSupabaseError(error);
        if (!data?.length) {
          return this.showSupabaseError(
            new Error("Sebagian status tidak dapat diubah oleh role akun ini."),
          );
        }
      }

      record.status = this.bulkTableStatus;
      record.time = updatedTime;
    }

    this.saveLocalFallback();
    this.bulkTableStatus = "";

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Status diperbarui!",
      timer: 1500,
    });
  },
  async deleteTableBulk() {
    if (this.selectedIds.length === 0) return;

    const requestedIds = [...this.selectedIds];

    const result = await Swal.fire({
      title: `Hapus ${requestedIds.length} data terpilih?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      confirmButtonText: "Ya, hapus!",
    });

    if (!result.isConfirmed) return;

    if (this.isSupabaseConnected) {
      const { data: deletedRows, error } = await this.supabaseClient
        .from("attendance")
        .delete()
        .in("id", requestedIds)
        .select("id");

      if (error) return this.showSupabaseError(error);

      const deletedIds = new Set(
        (deletedRows || []).map((row) => String(row.id)),
      );

      if (deletedIds.size === 0) {
        await this.fetchDataFromSupabase();
        Swal.fire(
          "Data tidak terhapus",
          "Supabase tidak mengonfirmasi penghapusan data terpilih.",
          "warning",
        );
        return;
      }

      this.records = this.records.filter(
        (record) => !deletedIds.has(String(record.id)),
      );
      this.selectedIds = this.selectedIds.filter(
        (id) => !deletedIds.has(String(id)),
      );
      this.saveLocalFallback();

      if (deletedIds.size < requestedIds.length) {
        Swal.fire(
          "Sebagian data terhapus",
          "Beberapa data tidak dapat dihapus oleh role akun ini.",
          "warning",
        );
        return;
      }

      Swal.fire("Terhapus!", "Data terpilih telah dihapus.", "success");

      return;
    }
    this.records = this.records.filter((r) => !this.selectedIds.includes(r.id));
    this.selectedIds = [];
    this.saveLocalFallback();
    Swal.fire("Terhapus!", "Data terpilih telah dihapus.", "success");
  },
  async clearAllData() {
    if (this.currentUser.role !== "admin") return;

    const result = await Swal.fire({
      title: "Kosongkan Seluruh Data?",
      text: "Semua catatan absensi akan dihapus permanen!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      confirmButtonText: "Kosongkan",
    });

    if (!result.isConfirmed) return;

    if (this.isSupabaseConnected) {
      const { data: deletedRows, error } = await this.supabaseClient
        .from("attendance")
        .delete()
        .not("id", "is", null)
        .select("id");

      if (error) return this.showSupabaseError(error);

      const deletedIds = new Set(
        (deletedRows || []).map((row) => String(row.id)),
      );
      this.records = this.records.filter(
        (record) => !deletedIds.has(String(record.id)),
      );
      this.selectedIds = this.selectedIds.filter(
        (id) => !deletedIds.has(String(id)),
      );
      this.saveLocalFallback();
      Swal.fire(
        "Bersih!",
        `${deletedIds.size} data absensi dihapus.`,
        "success",
      );

      return;
    }
    this.records = [];
    this.selectedIds = [];
    this.saveLocalFallback();
    Swal.fire("Bersih!", "Semua data absensi dikosongkan.", "success");
  },
  async refreshData() {
    if (this.isSupabaseConnected) {
      await this.fetchDataFromSupabase();
    } else {
      this.loadLocalFallback();
    }

    const existingIds = new Set(
      this.records.map((record) => String(record.id)),
    );
    this.selectedIds = this.selectedIds.filter((id) =>
      existingIds.has(String(id)),
    );
  },
  async resetAttendanceStatus() {
    const group = this.getCurrentGroup();

    if (!group) {
      Swal.fire(
        "Kelompok wajib diisi",
        "Isi kelompok sebelum reset absensi.",
        "warning",
      );
      return;
    }

    const targets = this.records.filter(
      (r) =>
        r.kelompok === group &&
        this.canUserModify(r.gender, r.kelompok, r.kategori_usia),
    );

    if (targets.length === 0) {
      Swal.fire("Data Kosong", "Tidak ada data yang dapat direset.", "info");
      return;
    }

    const result = await Swal.fire({
      title: `Reset ${targets.length} data ke "Tidak Hadir"?`,
      text: `Kondisi absensi tanggal ${this.selectedDate} akan disimpan ke histori terlebih dahulu.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#f59e0b",
      confirmButtonText: "Ya, reset",
      cancelButtonText: "Batal",
    });

    if (!result.isConfirmed) return;

    if (this.isSupabaseConnected) {
      Swal.fire({
        title: "Mereset absensi...",
        text: "Menyimpan histori dan memperbarui status, mohon tunggu.",
        allowOutsideClick: false,
        allowEscapeKey: false,
        showConfirmButton: false,
        didOpen: () => Swal.showLoading(),
      });

      const { data: affected, error } = await this.supabaseClient.rpc(
        "reset_attendance_status",
        {
          p_kelompok: group,
          p_date: this.selectedDate,
          p_jenis_sambung: this.jenisSambung,
          p_ids: targets.map((r) => r.id),
        },
      );

      if (error) return this.showSupabaseError(error);

      await this.fetchDataFromSupabase();

      return Swal.fire({
        icon: "success",
        title: "Reset berhasil",
        text: `${affected} data direset & disimpan ke histori.`,
        timer: 2000,
        showConfirmButton: false,
      });
    }

    const resetAt = new Date().toISOString();
    const history = JSON.parse(
      localStorage.getItem("attendance_history_v1") || "[]",
    );

    targets.forEach((r) => {
      history.push({
        id: crypto.randomUUID(),
        attendance_date: this.selectedDate,
        jenis_sambung: this.jenisSambung,
        kelompok: r.kelompok,
        name: r.name,
        gender: r.gender,
        status: r.status,
        time: r.time,
        source: r.source,
        reset_by: this.currentUser.email,
        reset_at: resetAt,
        kategori_usia: r.kategori_usia ?? null,
      });
      r.status = "Tidak Hadir";
      r.time = "-";
    });

    localStorage.setItem("attendance_history_v1", JSON.stringify(history));
    this.saveLocalFallback();

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: `${targets.length} data direset & disimpan ke histori`,
      showConfirmButton: false,
      timer: 2000,
    });
  },
  resolveAttendanceTime(record, status) {
    if (status !== "Hadir" || record.source !== "single") return "-";
    if (record.time !== "-") return record.time;

    return new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
  },
  async setRecordStatus(record, status) {
    if (
      !this.canSetStatus(record.gender, record.kelompok, record.kategori_usia)
    ) {
      Swal.fire(
        "Akses Ditolak",
        "Anda tidak diizinkan mengubah kehadiran data ini!",
        "error",
      );
      return;
    }

    if (record.status === status) return;

    const time = this.resolveAttendanceTime(record, status);

    if (this.isSupabaseConnected) {
      const { data, error } = await this.supabaseClient
        .from("attendance")
        .update({ status, time })
        .eq("id", record.id)
        .select("id");

      if (error) return this.showSupabaseError(error);
      if (!data?.length) {
        return this.showSupabaseError(
          new Error("Status tidak dapat diubah oleh role akun ini."),
        );
      }
    }

    record.status = status;
    record.time = time;
    this.saveLocalFallback();

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Status diperbarui!",
      showConfirmButton: false,
      timer: 1000,
    });
  },
  clearSelectedIds() {
    this.selectedIds = [];
  },
};
