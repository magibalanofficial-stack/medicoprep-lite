(() => {
  const uploadForm = document.getElementById("upload-form");
  const dropzone = document.getElementById("dropzone");
  const pdfInput = document.getElementById("pdf-input");
  const selectedFileEl = document.getElementById("selected-file");
  const uploadBtn = document.getElementById("upload-btn");
  const statusBanner = document.getElementById("status-banner");

  const docCountEl = document.getElementById("doc-count");
  const docListEl = document.getElementById("doc-list");
  const emptyStateEl = document.getElementById("empty-state");
  const documentViewEl = document.getElementById("document-view");

  const docTitleEl = document.getElementById("doc-title");
  const docMetaEl = document.getElementById("doc-meta");
  const llmStatusPillEl = document.getElementById("llm-status-pill");
  const generateBtn = document.getElementById("generate-btn");
  const genBanner = document.getElementById("gen-banner");
  const deleteBtn = document.getElementById("delete-btn");
  const statTotalEl = document.getElementById("stat-total");
  const statOkEl = document.getElementById("stat-ok");
  const statFlaggedEl = document.getElementById("stat-flagged");
  const statQuestionsEl = document.getElementById("stat-questions");
  const statRejectedEl = document.getElementById("stat-rejected");
  const filterAllBtn = document.getElementById("filter-all");
  const filterFlaggedBtn = document.getElementById("filter-flagged");
  const pagesListEl = document.getElementById("pages-list");

  const tabMapBtn = document.getElementById("tab-map");
  const tabExtractBtn = document.getElementById("tab-extract");
  const tabReviewBtn = document.getElementById("tab-review");
  const tabTestBtn = document.getElementById("tab-test");
  const reviewBadgeEl = document.getElementById("review-badge");
  const viewMapEl = document.getElementById("view-map");
  const viewExtractEl = document.getElementById("view-extract");
  const viewReviewEl = document.getElementById("view-review");
  const viewTestEl = document.getElementById("view-test");

  const themeToggleBtn = document.getElementById("theme-toggle");
  const themeIconMoon = document.getElementById("theme-icon-moon");
  const themeIconSun = document.getElementById("theme-icon-sun");
  const themeLabelEl = document.getElementById("theme-label");

  // Living Book Map elements
  const mapLoadingEl = document.getElementById("map-loading");
  const mapErrorEl = document.getElementById("map-error");
  const mapErrorTextEl = document.getElementById("map-error-text");
  const mapRetryBtn = document.getElementById("map-retry-btn");
  const mapEmptyEl = document.getElementById("map-empty");
  const mapDropzoneEl = document.getElementById("map-dropzone");
  const mapPdfInputEl = document.getElementById("map-pdf-input");
  const mapUploadBannerEl = document.getElementById("map-upload-banner");
  const mapUploadCtaBtn = document.getElementById("map-upload-cta");
  const envModalEl = document.getElementById("env-modal");
  const envModalCloseBtn = document.getElementById("env-modal-close");
  const envModalStatusEl = document.getElementById("env-modal-status");
  const mapContentEl = document.getElementById("map-content");
  const mapDocSelectEl = document.getElementById("map-doc-select");
  const mapDocMetaEl = document.getElementById("map-doc-meta");
  const mapBookTitleEl = document.getElementById("map-book-title");
  const mapStatCoverageEl = document.getElementById("map-stat-coverage");
  const mapStatCoveragePctEl = document.getElementById("map-stat-coverage-pct");
  const mapStatAccuracyEl = document.getElementById("map-stat-accuracy");
  const mapStatAccuracySubEl = document.getElementById("map-stat-accuracy-sub");
  const mapStatDueEl = document.getElementById("map-stat-due");
  const mapContinueBtn = document.getElementById("map-continue-btn");
  const mapContinueDetailEl = document.getElementById("map-continue-detail");
  const mapGridWorkspaceEl = document.getElementById("map-grid-workspace");
  const mapTilesEl = document.getElementById("map-tiles");
  const previewEmptyEl = document.getElementById("preview-empty");
  const previewContentEl = document.getElementById("preview-content");
  const previewPageKickerEl = document.getElementById("preview-page-kicker");
  const previewTitleEl = document.getElementById("preview-title");
  const previewBandTagEl = document.getElementById("preview-band-tag");
  const previewCoverageEl = document.getElementById("preview-coverage");
  const previewAccuracyEl = document.getElementById("preview-accuracy");
  const previewDueEl = document.getElementById("preview-due");
  const previewQcountEl = document.getElementById("preview-qcount");
  const previewFlagEl = document.getElementById("preview-flag");
  const previewExcerptEl = document.getElementById("preview-excerpt");
  const previewOpenBtn = document.getElementById("preview-open-btn");
  const mapZoomEl = document.getElementById("map-zoom");
  const zoomBackBtn = document.getElementById("zoom-back-btn");
  const zoomKickerEl = document.getElementById("zoom-kicker");
  const zoomTitleEl = document.getElementById("zoom-title");
  const zoomSummaryEl = document.getElementById("zoom-summary");
  const zoomFlagNoteEl = document.getElementById("zoom-flag-note");
  const zoomUnitsListEl = document.getElementById("zoom-units-list");

  const reviewDocFilterEl = document.getElementById("review-doc-filter");
  const rFilterAllBtn = document.getElementById("rfilter-all");
  const rFilterPendingBtn = document.getElementById("rfilter-pending");
  const rFilterApprovedBtn = document.getElementById("rfilter-approved");
  const rFilterRejectedBtn = document.getElementById("rfilter-rejected");
  const reviewCountPendingEl = document.getElementById("review-count-pending");
  const reviewCountApprovedEl = document.getElementById("review-count-approved");
  const reviewCountRejectedEl = document.getElementById("review-count-rejected");
  const reviewBannerEl = document.getElementById("review-banner");
  const reviewListEl = document.getElementById("review-list");

  const testDocFilterEl = document.getElementById("test-doc-filter");
  const testModeAllBtn = document.getElementById("tmode-all");
  const testModeDueBtn = document.getElementById("tmode-due");
  const startTestBtn = document.getElementById("start-test-btn");
  const progCoverageEl = document.getElementById("prog-coverage");
  const progAccuracyEl = document.getElementById("prog-accuracy");
  const progDueEl = document.getElementById("prog-due");
  const testBannerEl = document.getElementById("test-banner");
  const testAreaEl = document.getElementById("test-area");
  const testHistoryEl = document.getElementById("test-history");

  let selectedFile = null;
  let currentDoc = null;
  let flaggedOnly = false;
  let documentsCache = [];
  let isGenerating = false;
  let activeTab = "map";
  let currentMapData = null;
  let mapDocId = null;
  let selectedTilePage = null;
  let zoomedTilePage = null;
  let reviewStatusFilter = "all";
  let reviewDocFilter = "";
  let reviewQuestions = [];
  let editingQuestionId = null;
  let testQuestions = [];
  let testDocFilter = "";
  let testMode = "all";

  function showBanner(message, type) {
    statusBanner.textContent = message;
    statusBanner.className = `banner ${type}`;
  }

  function clearBanner() {
    statusBanner.textContent = "";
    statusBanner.className = "banner hidden";
  }

  function showGenBanner(message, type) {
    genBanner.textContent = message;
    genBanner.className = `banner ${type}`;
  }

  function clearGenBanner() {
    genBanner.textContent = "";
    genBanner.className = "banner hidden";
  }

  function formatTimestamp(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return date.toLocaleString();
  }

  function setSelectedFile(file) {
    clearBanner();
    if (!file) {
      selectedFile = null;
      selectedFileEl.textContent = "No file selected";
      uploadBtn.disabled = true;
      return;
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      selectedFile = null;
      selectedFileEl.textContent = "No file selected";
      uploadBtn.disabled = true;
      showBanner("Please select a .pdf file.", "error");
      return;
    }

    selectedFile = file;
    const sizeKB = Math.max(1, Math.round(file.size / 1024));
    selectedFileEl.textContent = `${file.name} (${sizeKB.toLocaleString()} KB)`;
    uploadBtn.disabled = false;
  }

  function renderDocumentList() {
    docCountEl.textContent = String(documentsCache.length);
    docListEl.innerHTML = "";

    if (documentsCache.length === 0) {
      const li = document.createElement("li");
      li.className = "empty-muted";
      li.textContent = "No PDFs uploaded yet.";
      docListEl.appendChild(li);
      return;
    }

    for (const doc of documentsCache) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "doc-item";
      if (currentDoc && currentDoc.id === doc.id) {
        btn.classList.add("active");
      }

      const name = document.createElement("span");
      name.className = "doc-item-name";
      name.textContent = doc.filename;
      name.title = doc.filename;

      const meta = document.createElement("span");
      meta.className = "doc-item-meta";

      const pagesSpan = document.createElement("span");
      const qCount = doc.question_count || 0;
      pagesSpan.textContent = `${doc.page_count}p · ${qCount} Q`;

      const flagSpan = document.createElement("span");
      if (doc.flagged_count > 0) {
        flagSpan.className = "doc-item-flag";
        flagSpan.textContent = `${doc.flagged_count} flagged`;
      } else {
        flagSpan.textContent = "All clear";
      }

      meta.appendChild(pagesSpan);
      meta.appendChild(flagSpan);
      btn.appendChild(name);
      btn.appendChild(meta);

      btn.addEventListener("click", () => loadDocument(doc.id));
      li.appendChild(btn);
      docListEl.appendChild(li);
    }
  }

  function renderPages() {
    pagesListEl.innerHTML = "";
    if (!currentDoc) return;

    const visiblePages = flaggedOnly
      ? currentDoc.pages.filter((page) => page.needs_manual_check)
      : currentDoc.pages;

    if (visiblePages.length === 0) {
      const card = document.createElement("div");
      card.className = "card empty-state";
      const p = document.createElement("p");
      p.textContent = flaggedOnly
        ? "No pages were flagged as needing manual check in this PDF."
        : "No pages found.";
      card.appendChild(p);
      pagesListEl.appendChild(card);
      return;
    }

    for (const page of visiblePages) {
      const card = document.createElement("article");
      card.className = page.needs_manual_check ? "page-card flagged" : "page-card";

      const header = document.createElement("div");
      header.className = "page-header";

      const heading = document.createElement("div");
      heading.className = "page-heading";

      const pageNum = document.createElement("span");
      pageNum.className = "page-number";
      pageNum.textContent = `Page ${page.page_number}`;

      const badge = document.createElement("span");
      if (page.needs_manual_check) {
        badge.className = "badge badge-warn";
        badge.textContent = "Needs manual check";
      } else {
        badge.className = "badge badge-ok";
        badge.textContent = "Text OK";
      }

      const qBadge = document.createElement("span");
      const pageQuestions = page.questions || [];
      if (page.questions_status === "done") {
        qBadge.className = "badge badge-info";
        qBadge.textContent = `Done · ${pageQuestions.length} Q`;
      } else if (page.questions_status === "skipped") {
        qBadge.className = "badge badge-neutral";
        qBadge.textContent = "Skipped (no text)";
      } else {
        qBadge.className = "badge badge-neutral";
        qBadge.textContent = "Questions pending";
      }

      heading.appendChild(pageNum);
      heading.appendChild(badge);
      heading.appendChild(qBadge);

      const stats = document.createElement("span");
      stats.className = "page-stats";
      const imageLabel = page.image_count === 1 ? "image" : "images";
      stats.textContent = `${page.word_count.toLocaleString()} words · ${page.char_count.toLocaleString()} chars · ${page.image_count} ${imageLabel}`;

      header.appendChild(heading);
      header.appendChild(stats);
      card.appendChild(header);

      if (page.needs_manual_check && page.flag_reasons.length > 0) {
        const reasons = document.createElement("div");
        reasons.className = "flag-reasons";
        reasons.textContent = `Flag reason: ${page.flag_reasons.join(" · ")}`;
        card.appendChild(reasons);
      }

      const body = document.createElement("div");
      body.className = "page-body";

      if (page.text_content) {
        const pre = document.createElement("pre");
        pre.className = "page-text";
        pre.textContent = page.text_content;
        body.appendChild(pre);
      } else {
        const empty = document.createElement("p");
        empty.className = "page-text-empty";
        empty.textContent = "No extractable text found on this page.";
        body.appendChild(empty);
      }

      card.appendChild(body);
      card.appendChild(buildQuestionsSection(page));
      pagesListEl.appendChild(card);
    }
  }

  function buildQuestionsSection(page) {
    const section = document.createElement("div");
    section.className = "questions-section";

    const header = document.createElement("div");
    header.className = "questions-header";

    const title = document.createElement("h3");
    title.className = "questions-title";
    const questions = page.questions || [];
    title.textContent =
      page.questions_status === "done"
        ? `Generated questions (${questions.length})`
        : page.questions_status === "skipped"
        ? "Questions skipped (insufficient text on this page)"
        : "Questions not generated yet";
    header.appendChild(title);

    if (page.questions_status === "pending" && page.char_count >= 40) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary btn-small";
      btn.textContent = isGenerating ? "Generating..." : "Generate this page";
      btn.disabled = isGenerating;
      btn.addEventListener("click", () => runGeneration(page.page_number));
      header.appendChild(btn);
    } else if (page.rejected_count > 0) {
      const note = document.createElement("span");
      note.className = "rejected-note";
      note.textContent = `${page.rejected_count} rejected (quote not found on page)`;
      header.appendChild(note);
    }

    section.appendChild(header);

    if (page.questions_status === "done" && questions.length === 0) {
      const empty = document.createElement("p");
      empty.className = "page-text-empty";
      empty.textContent =
        page.rejected_count > 0
          ? "All candidate questions were rejected because their supporting quotes did not match this page."
          : "No questions were saved for this page.";
      section.appendChild(empty);
      return section;
    }

    for (const q of questions) {
      const qCard = document.createElement("div");
      qCard.className = "question-card";

      const meta = document.createElement("div");
      meta.className = "question-meta";

      const typeBadge = document.createElement("span");
      typeBadge.className = "badge badge-info";
      typeBadge.textContent = q.question_type === "mcq" ? "MCQ" : "Fill in the blank";

      const unitBadge = document.createElement("span");
      unitBadge.className = "badge badge-neutral";
      unitBadge.textContent = `Page ${q.page_number} · Unit ${q.unit_index}`;

      const revBadge = createReviewBadge(q.review_status || "pending");

      meta.appendChild(typeBadge);
      meta.appendChild(unitBadge);
      meta.appendChild(revBadge);
      qCard.appendChild(meta);

      const qText = document.createElement("p");
      qText.className = "question-text";
      qText.textContent = q.question_text;
      qCard.appendChild(qText);

      if (q.question_type === "mcq" && Array.isArray(q.options) && q.options.length > 0) {
        const list = document.createElement("ol");
        list.className = "question-options";
        list.type = "A";
        for (const opt of q.options) {
          const li = document.createElement("li");
          li.textContent = opt;
          list.appendChild(li);
        }
        qCard.appendChild(list);
      }

      const details = document.createElement("details");
      details.className = "answer-reveal";
      const summary = document.createElement("summary");
      summary.textContent = "Show answer";
      const ans = document.createElement("p");
      ans.className = "answer-value";
      ans.textContent = q.answer_text;
      details.appendChild(summary);
      details.appendChild(ans);
      qCard.appendChild(details);

      const quoteBox = document.createElement("blockquote");
      quoteBox.className = "quote-box";
      const quoteLabel = document.createElement("span");
      quoteLabel.className = "quote-label";
      quoteLabel.textContent = `Exact supporting quote · Page ${q.page_number}`;
      const quoteText = document.createElement("span");
      quoteText.textContent = `"${q.supporting_quote}"`;
      quoteBox.appendChild(quoteLabel);
      quoteBox.appendChild(quoteText);
      qCard.appendChild(quoteBox);

      section.appendChild(qCard);
    }

    return section;
  }

  function renderCurrentDocument() {
    if (!currentDoc) {
      emptyStateEl.classList.remove("hidden");
      documentViewEl.classList.add("hidden");
      return;
    }

    emptyStateEl.classList.add("hidden");
    documentViewEl.classList.remove("hidden");

    const pendingCount = currentDoc.pages.filter(
      (page) => page.questions_status === "pending"
    ).length;

    docTitleEl.textContent = currentDoc.filename;
    docMetaEl.textContent = `Uploaded ${formatTimestamp(currentDoc.uploaded_at)} · ${
      currentDoc.generated_pages_count || 0
    } of ${currentDoc.page_count} page(s) generated`;
    statTotalEl.textContent = String(currentDoc.page_count);
    statOkEl.textContent = String(currentDoc.page_count - currentDoc.flagged_count);
    statFlaggedEl.textContent = String(currentDoc.flagged_count);
    statQuestionsEl.textContent = String(currentDoc.question_count || 0);
    statRejectedEl.textContent = String(currentDoc.rejected_count || 0);

    generateBtn.disabled = isGenerating || pendingCount === 0;
    if (isGenerating) {
      generateBtn.textContent = "Generating...";
    } else if (pendingCount === 0) {
      generateBtn.textContent = "All pages done";
    } else {
      generateBtn.textContent = `Generate Questions (${pendingCount} pending)`;
    }

    filterAllBtn.classList.toggle("active", !flaggedOnly);
    filterFlaggedBtn.classList.toggle("active", flaggedOnly);

    renderPages();
  }

  async function fetchConfigStatus() {
    try {
      const res = await fetch("/api/config/status");
      if (!res.ok) return;
      const data = await res.json();
      if (data.configured) {
        llmStatusPillEl.textContent = `Model: ${data.model}`;
        llmStatusPillEl.className = "meta-pill meta-pill-btn ok";
        llmStatusPillEl.title = ".env configured — click for details";
        envModalStatusEl.textContent = `Configured and ready with model "${data.model}". To change it, edit your local .env file and restart the server.`;
      } else {
        llmStatusPillEl.textContent = ".env missing";
        llmStatusPillEl.className = "meta-pill meta-pill-btn warn";
        llmStatusPillEl.title = "Click for .env setup steps";
      }
    } catch (_err) {
      llmStatusPillEl.textContent = ".env check failed";
      llmStatusPillEl.className = "meta-pill meta-pill-btn warn";
    }
  }

  async function runGeneration(pageNumber = null) {
    if (!currentDoc || isGenerating) return;
    isGenerating = true;
    clearGenBanner();
    renderCurrentDocument();

    try {
      const query = pageNumber !== null ? `?page_number=${pageNumber}` : "";
      const res = await fetch(`/api/documents/${currentDoc.id}/generate${query}`, {
        method: "POST",
      });
      const payload = await res.json();
      if (!res.ok) {
        showGenBanner(payload.detail || "Question generation failed.", "error");
        return;
      }

      if (payload.document) {
        currentDoc = payload.document;
      }
      await fetchDocuments();
      await refreshPendingBadge();

      const parts = [
        `Processed ${payload.pages_processed} page(s)`,
        `saved ${payload.questions_saved} question(s)`,
      ];
      if (payload.questions_rejected > 0) {
        parts.push(`rejected ${payload.questions_rejected} (quote not found)`);
      }
      if (payload.pages_skipped_already_done > 0) {
        parts.push(`skipped ${payload.pages_skipped_already_done} already done`);
      }
      if (payload.pages_skipped_no_text > 0) {
        parts.push(`skipped ${payload.pages_skipped_no_text} without enough text`);
      }

      if (payload.errors && payload.errors.length > 0) {
        showGenBanner(`${parts.join(" · ")}. Error: ${payload.errors.join(" | ")}`, "error");
      } else {
        showGenBanner(`${parts.join(" · ")}.`, "success");
      }
    } catch (_err) {
      showGenBanner("Network error while generating questions.", "error");
    } finally {
      isGenerating = false;
      renderCurrentDocument();
    }
  }

  async function fetchDocuments() {
    const res = await fetch("/api/documents");
    if (!res.ok) return;
    const data = await res.json();
    documentsCache = data.documents || [];
    renderDocumentList();
    syncDocDropdowns();
  }

  function createReviewBadge(status) {
    const badge = document.createElement("span");
    if (status === "approved") {
      badge.className = "badge badge-approved";
      badge.textContent = "Approved";
    } else if (status === "rejected") {
      badge.className = "badge badge-rejected";
      badge.textContent = "Rejected";
    } else {
      badge.className = "badge badge-pending";
      badge.textContent = "Pending review";
    }
    return badge;
  }

  function syncDocDropdowns() {
    const dropdowns = [
      { el: reviewDocFilterEl, current: reviewDocFilter },
      { el: testDocFilterEl, current: testDocFilter },
    ];
    for (const { el, current } of dropdowns) {
      el.innerHTML = "";
      const allOpt = document.createElement("option");
      allOpt.value = "";
      allOpt.textContent = "All PDFs";
      el.appendChild(allOpt);
      for (const doc of documentsCache) {
        const opt = document.createElement("option");
        opt.value = String(doc.id);
        opt.textContent = `${doc.filename} (${doc.approved_count || 0}/${doc.question_count || 0} approved)`;
        el.appendChild(opt);
      }
      el.value = documentsCache.some((d) => String(d.id) === current) ? current : "";
    }
    reviewDocFilter = reviewDocFilterEl.value;
    testDocFilter = testDocFilterEl.value;
  }

  function showElementBanner(el, message, type) {
    el.textContent = message;
    el.className = `banner ${type}`;
  }

  function clearElementBanner(el) {
    el.textContent = "";
    el.className = "banner hidden";
  }

  function applyThemeUI() {
    const theme = document.documentElement.getAttribute("data-theme") || "light";
    const isDark = theme === "dark";
    themeIconMoon.classList.toggle("hidden", isDark);
    themeIconSun.classList.toggle("hidden", !isDark);
    themeLabelEl.textContent = isDark ? "Light" : "Dark";
    themeToggleBtn.setAttribute(
      "aria-label",
      isDark ? "Switch to light mode" : "Switch to dark mode"
    );
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("medicoprep-theme", next);
    } catch (_err) {}
    applyThemeUI();
  }

  function showMapState(state) {
    mapLoadingEl.classList.toggle("hidden", state !== "loading");
    mapErrorEl.classList.toggle("hidden", state !== "error");
    mapEmptyEl.classList.toggle("hidden", state !== "empty");
    mapContentEl.classList.toggle("hidden", state !== "content");
  }

  function bandDisplayLabel(band) {
    if (band === "low") return "Low";
    if (band === "mid") return "Mid";
    if (band === "high") return "High";
    return "Untested";
  }

  function bandCode(band) {
    if (band === "low") return "Low";
    if (band === "mid") return "Mid";
    if (band === "high") return "High";
    return "Untested";
  }

  function cleanBookTitle(filename) {
    return (filename || "")
      .replace(/\.pdf$/i, "")
      .replace(/_/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function truncateAtWord(text, maxLen = 220) {
    const clean = (text || "").replace(/\s+/g, " ").trim();
    if (clean.length <= maxLen) return clean;
    const slice = clean.slice(0, maxLen);
    const lastSpace = slice.lastIndexOf(" ");
    const base = (lastSpace > 80 ? slice.slice(0, lastSpace) : slice).replace(/[,;:\s-]+$/, "");
    return `${base}…`;
  }

  function syncMapDocSelect() {
    mapDocSelectEl.innerHTML = "";
    for (const doc of documentsCache) {
      const opt = document.createElement("option");
      opt.value = String(doc.id);
      opt.textContent = cleanBookTitle(doc.filename);
      mapDocSelectEl.appendChild(opt);
    }
    if (mapDocId !== null) {
      mapDocSelectEl.value = String(mapDocId);
    }
  }

  function renderPagePreview(page) {
    if (!page) {
      previewEmptyEl.classList.remove("hidden");
      previewContentEl.classList.add("hidden");
      return;
    }

    previewEmptyEl.classList.add("hidden");
    previewContentEl.classList.remove("hidden");

    previewPageKickerEl.textContent = `Page ${page.page_number} of ${currentMapData.page_count}`;
    previewTitleEl.textContent =
      page.unit_count > 0
        ? `${page.unit_count} knowledge ${page.unit_count === 1 ? "unit" : "units"}`
        : "No extractable units";

    previewBandTagEl.className = `band-tag band-${page.accuracy_band}`;
    previewBandTagEl.textContent = bandDisplayLabel(page.accuracy_band);

    previewCoverageEl.textContent = `${page.units_assessed} / ${page.unit_count} (${Math.round(
      page.coverage_pct
    )}%)`;
    previewAccuracyEl.textContent =
      page.accuracy_pct === null
        ? "Not tested"
        : `${Math.round(page.accuracy_pct)}% (${page.correct}/${page.attempts})${
            page.attempts < 3 ? " · Early result" : ""
          }`;
    previewDueEl.textContent = String(page.due_count);
    previewQcountEl.textContent = `${page.approved_count}/${page.question_count} approved`;

    if (page.needs_manual_check && page.flag_reasons.length > 0) {
      previewFlagEl.textContent = `Needs manual check: ${page.flag_reasons.join(" · ")}`;
      previewFlagEl.classList.remove("hidden");
    } else {
      previewFlagEl.classList.add("hidden");
    }

    previewExcerptEl.textContent =
      page.text_preview
        ? truncateAtWord(page.text_preview, 220)
        : "No extractable text was found on this page.";
    previewOpenBtn.onclick = () => openPageZoom(page.page_number);
  }

  function openPageZoom(pageNumber) {
    if (!currentMapData) return;
    const page = currentMapData.pages.find((p) => p.page_number === pageNumber);
    if (!page) return;

    zoomedTilePage = pageNumber;
    mapGridWorkspaceEl.classList.add("hidden");
    mapZoomEl.classList.remove("hidden");

    zoomKickerEl.textContent = `Page ${page.page_number} · ${currentMapData.filename}`;
    zoomTitleEl.textContent =
      page.unit_count > 0
        ? `${page.unit_count} Knowledge ${page.unit_count === 1 ? "Unit" : "Units"}`
        : "No Knowledge Units";

    const accText =
      page.accuracy_pct === null
        ? "Not tested"
        : `${Math.round(page.accuracy_pct)}% accuracy${
            page.attempts < 3 ? " (Early result)" : ""
          }`;
    zoomSummaryEl.textContent = `${page.units_assessed}/${page.unit_count} assessed · ${accText} · ${page.due_count} due`;

    if (page.needs_manual_check && page.flag_reasons.length > 0) {
      zoomFlagNoteEl.textContent = `Needs manual check: ${page.flag_reasons.join(" · ")}`;
      zoomFlagNoteEl.classList.remove("hidden");
    } else {
      zoomFlagNoteEl.classList.add("hidden");
    }

    zoomUnitsListEl.innerHTML = "";
    if (!page.units || page.units.length === 0) {
      const empty = document.createElement("p");
      empty.className = "preview-placeholder";
      empty.textContent = "This page has too little extractable text to split into knowledge units.";
      zoomUnitsListEl.appendChild(empty);
      return;
    }

    for (const unit of page.units) {
      const row = document.createElement("div");
      row.className = "unit-row";

      const idx = document.createElement("div");
      idx.className = "unit-index";
      idx.textContent = `Unit ${unit.unit_index}`;

      const text = document.createElement("p");
      text.className = "unit-text";
      text.textContent = unit.text;

      const meta = document.createElement("div");
      meta.className = "unit-meta";

      const status = document.createElement("span");
      if (unit.is_due) {
        status.className = "unit-status due";
        status.textContent = "Revision due";
      } else if (unit.assessed) {
        status.className = "unit-status assessed";
        status.textContent = `Assessed (${unit.correct}/${unit.attempts})`;
      } else {
        status.className = "unit-status untested";
        status.textContent = "Not tested";
      }

      const qMeta = document.createElement("span");
      qMeta.textContent = `${unit.approved_count}/${unit.question_count} approved Q`;

      meta.appendChild(status);
      meta.appendChild(qMeta);
      row.appendChild(idx);
      row.appendChild(text);
      row.appendChild(meta);
      zoomUnitsListEl.appendChild(row);
    }
  }

  function closePageZoom() {
    zoomedTilePage = null;
    mapZoomEl.classList.add("hidden");
    mapGridWorkspaceEl.classList.remove("hidden");
  }

  function createWarningSvg() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", "12");
    svg.setAttribute("height", "12");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("aria-label", "Needs manual check");
    const p1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p1.setAttribute("d", "M8 2L14 13H2L8 2z");
    const p2 = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p2.setAttribute("d", "M8 6.5v3M8 11.3v.1");
    svg.appendChild(p1);
    svg.appendChild(p2);
    return svg;
  }

  function renderLivingBookMap(data) {
    currentMapData = data;
    syncMapDocSelect();

    mapBookTitleEl.textContent = cleanBookTitle(data.filename);
    mapDocMetaEl.textContent = `${data.page_count} ${
      data.page_count === 1 ? "page" : "pages"
    } · ${data.flagged_count} flagged`;

    mapStatCoverageEl.textContent = `${data.units_assessed} / ${data.total_units}`;
    mapStatCoveragePctEl.textContent = `${Math.round(data.coverage_pct)}% of units assessed`;

    if (data.accuracy_pct === null) {
      mapStatAccuracyEl.textContent = "—";
      mapStatAccuracySubEl.textContent = "Not tested yet";
    } else {
      mapStatAccuracyEl.textContent = `${Math.round(data.accuracy_pct)}%`;
      mapStatAccuracySubEl.textContent = `${data.correct_attempts} / ${data.total_attempts} attempted`;
    }

    mapStatDueEl.textContent = String(data.due_count);

    const task = data.next_task || { label: "Continue", detail: "", target_tab: "extract" };
    mapContinueDetailEl.textContent = task.detail || "";
    mapContinueBtn.onclick = () => {
      if (task.target_tab === "test") {
        testMode = task.mode === "due" ? "due" : "all";
        testDocFilter = String(data.document_id);
        switchTab("test");
        startTest();
      } else if (task.target_tab === "review") {
        reviewDocFilter = String(data.document_id);
        reviewStatusFilter = "pending";
        switchTab("review");
      } else {
        switchTab("extract");
        loadDocument(data.document_id);
      }
    };

    mapTilesEl.innerHTML = "";
    for (const page of data.pages) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = `folio-tile band-${page.accuracy_band}`;
      tile.setAttribute("role", "listitem");
      tile.setAttribute("data-page", String(page.page_number));
      tile.setAttribute(
        "data-selected",
        selectedTilePage === page.page_number ? "true" : "false"
      );

      const accText =
        page.accuracy_pct === null ? "not tested" : `${Math.round(page.accuracy_pct)}% accuracy`;
      tile.setAttribute(
        "aria-label",
        `Page ${page.page_number}, ${Math.round(page.coverage_pct)}% coverage, ${accText}${
          page.due_count > 0 ? `, ${page.due_count} revision due` : ""
        }${page.needs_manual_check ? ", needs manual check" : ""}`
      );

      const fill = document.createElement("div");
      fill.className = "tile-fill";
      // Untested pages stay as empty outlines (0% fill).
      // Tested pages show bottom-up fill = coverage % (minimum 16% sliver so 0% accuracy is unmistakably filled).
      if (page.accuracy_band !== "untested") {
        const visibleHeight = page.coverage_pct > 0 ? Math.max(16, page.coverage_pct) : 16;
        fill.style.height = `${visibleHeight}%`;
      } else {
        fill.style.height = "0%";
      }
      tile.appendChild(fill);

      const top = document.createElement("div");
      top.className = "tile-top";
      const num = document.createElement("span");
      num.className = "tile-page-num";
      num.textContent = String(page.page_number);
      top.appendChild(num);

      const indicators = document.createElement("span");
      indicators.style.display = "inline-flex";
      indicators.style.alignItems = "center";
      indicators.style.gap = "4px";
      if (page.needs_manual_check) {
        const flag = document.createElement("span");
        flag.className = "tile-flag";
        flag.title = "Needs manual check";
        flag.appendChild(createWarningSvg());
        indicators.appendChild(flag);
      }
      if (page.due_count > 0) {
        const dot = document.createElement("span");
        dot.className = "tile-due-dot";
        dot.title = `${page.due_count} revision due`;
        indicators.appendChild(dot);
      }
      top.appendChild(indicators);

      const bottom = document.createElement("div");
      bottom.className = "tile-bottom";
      const acc = document.createElement("span");
      acc.className = "tile-acc";
      acc.textContent =
        page.accuracy_pct === null ? "—" : `${Math.round(page.accuracy_pct)}%`;
      const code = document.createElement("span");
      code.className = "tile-band-code";
      code.textContent = bandCode(page.accuracy_band);
      bottom.appendChild(acc);
      bottom.appendChild(code);

      tile.appendChild(top);
      tile.appendChild(bottom);

      // Desktop hover previews page without overwriting tap-selection permanently
      tile.addEventListener("mouseenter", () => {
        if (window.matchMedia("(hover: hover)").matches) {
          renderPagePreview(page);
        }
      });

      // Tablet-friendly: first tap selects & previews; second tap on same tile zooms in
      tile.addEventListener("click", () => {
        if (selectedTilePage === page.page_number) {
          openPageZoom(page.page_number);
          return;
        }
        selectedTilePage = page.page_number;
        mapTilesEl.querySelectorAll(".folio-tile").forEach((el) => {
          el.setAttribute(
            "data-selected",
            el.getAttribute("data-page") === String(page.page_number) ? "true" : "false"
          );
        });
        renderPagePreview(page);
      });

      mapTilesEl.appendChild(tile);
    }

    if (zoomedTilePage !== null) {
      openPageZoom(zoomedTilePage);
    } else {
      closePageZoom();
      const activePreview =
        data.pages.find((p) => p.page_number === selectedTilePage) || data.pages[0] || null;
      if (activePreview) {
        selectedTilePage = activePreview.page_number;
        const firstTile = mapTilesEl.querySelector(
          `[data-page="${activePreview.page_number}"]`
        );
        if (firstTile) firstTile.setAttribute("data-selected", "true");
      }
      renderPagePreview(activePreview);
    }

    showMapState("content");
  }

  async function loadLivingBookMap(preferredDocId = null) {
    showMapState("loading");
    try {
      await fetchDocuments();
      if (documentsCache.length === 0) {
        currentMapData = null;
        mapDocId = null;
        showMapState("empty");
        return;
      }

      if (preferredDocId !== null) {
        mapDocId = preferredDocId;
      } else if (
        mapDocId === null ||
        !documentsCache.some((d) => d.id === mapDocId)
      ) {
        mapDocId = documentsCache[0].id;
      }

      const res = await fetch(`/api/documents/${mapDocId}/map`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        mapErrorTextEl.textContent = err.detail || "Could not load book map data.";
        showMapState("error");
        return;
      }
      const data = await res.json();
      renderLivingBookMap(data);
    } catch (_err) {
      mapErrorTextEl.textContent = "Network error while loading your Living Book Map.";
      showMapState("error");
    }
  }

  function switchTab(tab) {
    activeTab = tab;
    tabMapBtn.classList.toggle("active", tab === "map");
    tabExtractBtn.classList.toggle("active", tab === "extract");
    tabReviewBtn.classList.toggle("active", tab === "review");
    tabTestBtn.classList.toggle("active", tab === "test");
    viewMapEl.classList.toggle("hidden", tab !== "map");
    viewExtractEl.classList.toggle("hidden", tab !== "extract");
    viewReviewEl.classList.toggle("hidden", tab !== "review");
    viewTestEl.classList.toggle("hidden", tab !== "test");

    if (tab === "map") {
      loadLivingBookMap(mapDocId);
    } else if (tab === "review") {
      fetchReviewQuestions();
    } else if (tab === "test") {
      clearElementBanner(testBannerEl);
      syncDocDropdowns();
      fetchProgress();
      if (testAreaEl.children.length === 0) {
        loadTestPreviewMessage();
      }
    }
  }

  async function refreshPendingBadge() {
    try {
      const res = await fetch("/api/questions");
      if (!res.ok) return;
      const data = await res.json();
      const pending = (data.counts && data.counts.pending) || 0;
      reviewBadgeEl.textContent = String(pending);
      reviewBadgeEl.classList.toggle("hidden", pending === 0);
    } catch (_err) {
      // Ignore badge refresh failures
    }
  }

  async function fetchReviewQuestions() {
    clearElementBanner(reviewBannerEl);
    const params = new URLSearchParams();
    if (reviewDocFilter) params.set("document_id", reviewDocFilter);
    if (reviewStatusFilter !== "all") params.set("status", reviewStatusFilter);

    const res = await fetch(`/api/questions?${params.toString()}`);
    if (!res.ok) {
      showElementBanner(reviewBannerEl, "Failed to load questions for review.", "error");
      return;
    }
    const data = await res.json();
    reviewQuestions = data.questions || [];
    const counts = data.counts || { pending: 0, approved: 0, rejected: 0 };

    reviewCountPendingEl.textContent = String(counts.pending);
    reviewCountApprovedEl.textContent = String(counts.approved);
    reviewCountRejectedEl.textContent = String(counts.rejected);

    if (!reviewDocFilter) {
      reviewBadgeEl.textContent = String(counts.pending);
      reviewBadgeEl.classList.toggle("hidden", counts.pending === 0);
    }

    rFilterAllBtn.classList.toggle("active", reviewStatusFilter === "all");
    rFilterPendingBtn.classList.toggle("active", reviewStatusFilter === "pending");
    rFilterApprovedBtn.classList.toggle("active", reviewStatusFilter === "approved");
    rFilterRejectedBtn.classList.toggle("active", reviewStatusFilter === "rejected");

    renderReviewList();
  }

  async function submitQuestionReview(questionId, body, successMessage) {
    clearElementBanner(reviewBannerEl);
    const res = await fetch(`/api/questions/${questionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await res.json();
    if (!res.ok) {
      showElementBanner(reviewBannerEl, payload.detail || "Could not update question.", "error");
      return false;
    }
    editingQuestionId = null;
    showElementBanner(reviewBannerEl, successMessage, "success");
    await fetchDocuments();
    if (currentDoc) {
      const docRes = await fetch(`/api/documents/${currentDoc.id}`);
      if (docRes.ok) {
        currentDoc = await docRes.json();
        renderCurrentDocument();
      }
    }
    await fetchReviewQuestions();
    await refreshPendingBadge();
    return true;
  }

  function renderReviewList() {
    reviewListEl.innerHTML = "";

    if (reviewQuestions.length === 0) {
      const empty = document.createElement("div");
      empty.className = "card empty-state";
      const h2 = document.createElement("h2");
      h2.textContent = "No questions match this filter";
      const p = document.createElement("p");
      p.textContent =
        reviewStatusFilter === "all"
          ? "Generate questions from a PDF first, then come back here to approve, edit, or reject them."
          : `There are no ${reviewStatusFilter} questions right now.`;
      empty.appendChild(h2);
      empty.appendChild(p);
      reviewListEl.appendChild(empty);
      return;
    }

    for (const q of reviewQuestions) {
      const card = document.createElement("article");
      card.className = `review-card status-${q.review_status}`;

      const left = document.createElement("div");
      left.className = "review-left";

      const meta = document.createElement("div");
      meta.className = "question-meta";

      const typeBadge = document.createElement("span");
      typeBadge.className = "badge badge-info";
      typeBadge.textContent = q.question_type === "mcq" ? "MCQ" : "Fill in the blank";

      const pageBadge = document.createElement("span");
      pageBadge.className = "badge badge-neutral";
      pageBadge.textContent = `Page ${q.page_number} · Unit ${q.unit_index}`;

      meta.appendChild(typeBadge);
      meta.appendChild(pageBadge);
      meta.appendChild(createReviewBadge(q.review_status));
      left.appendChild(meta);

      if (editingQuestionId === q.id) {
        const form = document.createElement("div");
        form.className = "edit-form";

        const qField = document.createElement("label");
        qField.className = "edit-field";
        qField.textContent = "Question text";
        const qInput = document.createElement("textarea");
        qInput.value = q.question_text;
        qField.appendChild(qInput);
        form.appendChild(qField);

        let optInputs = [];
        if (q.question_type === "mcq") {
          const optsLabel = document.createElement("span");
          optsLabel.className = "edit-field";
          optsLabel.textContent = "Options (at least 2)";
          form.appendChild(optsLabel);
          const currentOpts = q.options.length > 0 ? q.options : ["", "", "", ""];
          optInputs = currentOpts.map((optVal, i) => {
            const input = document.createElement("input");
            input.type = "text";
            input.value = optVal;
            input.placeholder = `Option ${String.fromCharCode(65 + i)}`;
            form.appendChild(input);
            return input;
          });
        }

        const ansField = document.createElement("label");
        ansField.className = "edit-field";
        ansField.textContent = "Answer";
        const ansInput = document.createElement("input");
        ansInput.type = "text";
        ansInput.value = q.answer_text;
        ansField.appendChild(ansInput);
        form.appendChild(ansField);

        const actions = document.createElement("div");
        actions.className = "review-actions";

        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "btn btn-primary btn-small";
        saveBtn.textContent = "Save";
        saveBtn.addEventListener("click", () => {
          const payload = {
            question_text: qInput.value,
            answer_text: ansInput.value,
          };
          if (q.question_type === "mcq") {
            payload.options = optInputs.map((i) => i.value);
          }
          submitQuestionReview(q.id, payload, `Saved edits to question #${q.id}.`);
        });

        const saveApproveBtn = document.createElement("button");
        saveApproveBtn.type = "button";
        saveApproveBtn.className = "btn btn-approve btn-small";
        saveApproveBtn.textContent = "Save & Approve";
        saveApproveBtn.addEventListener("click", () => {
          const payload = {
            review_status: "approved",
            question_text: qInput.value,
            answer_text: ansInput.value,
          };
          if (q.question_type === "mcq") {
            payload.options = optInputs.map((i) => i.value);
          }
          submitQuestionReview(q.id, payload, `Saved and approved question #${q.id}.`);
        });

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "btn btn-secondary btn-small";
        cancelBtn.textContent = "Cancel";
        cancelBtn.addEventListener("click", () => {
          editingQuestionId = null;
          renderReviewList();
        });

        actions.appendChild(saveBtn);
        actions.appendChild(saveApproveBtn);
        actions.appendChild(cancelBtn);
        form.appendChild(actions);
        left.appendChild(form);
      } else {
        const qText = document.createElement("p");
        qText.className = "question-text";
        qText.textContent = q.question_text;
        left.appendChild(qText);

        if (q.question_type === "mcq" && Array.isArray(q.options) && q.options.length > 0) {
          const list = document.createElement("ol");
          list.className = "question-options";
          list.type = "A";
          for (const opt of q.options) {
            const li = document.createElement("li");
            li.textContent = opt;
            list.appendChild(li);
          }
          left.appendChild(list);
        }

        const ans = document.createElement("p");
        ans.className = "answer-value";
        ans.textContent = `Answer: ${q.answer_text}`;
        left.appendChild(ans);

        const actions = document.createElement("div");
        actions.className = "review-actions";

        if (q.review_status !== "approved") {
          const approveBtn = document.createElement("button");
          approveBtn.type = "button";
          approveBtn.className = "btn btn-approve btn-small";
          approveBtn.textContent = "Approve";
          approveBtn.addEventListener("click", () =>
            submitQuestionReview(
              q.id,
              { review_status: "approved" },
              `Approved question on Page ${q.page_number}.`
            )
          );
          actions.appendChild(approveBtn);
        }

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-secondary btn-small";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", () => {
          editingQuestionId = q.id;
          renderReviewList();
        });
        actions.appendChild(editBtn);

        if (q.review_status !== "rejected") {
          const rejectBtn = document.createElement("button");
          rejectBtn.type = "button";
          rejectBtn.className = "btn btn-danger-outline btn-small";
          rejectBtn.textContent = "Reject";
          rejectBtn.addEventListener("click", () =>
            submitQuestionReview(
              q.id,
              { review_status: "rejected" },
              `Rejected question on Page ${q.page_number}.`
            )
          );
          actions.appendChild(rejectBtn);
        }

        left.appendChild(actions);
      }

      const right = document.createElement("div");
      right.className = "review-right";

      const heading = document.createElement("div");
      heading.className = "source-quote-heading";
      heading.textContent = `Source quote · Page ${q.page_number}${q.filename ? ` · ${q.filename}` : ""}`;

      const quoteBody = document.createElement("blockquote");
      quoteBody.className = "source-quote-body";
      quoteBody.textContent = `"${q.supporting_quote}"`;

      right.appendChild(heading);
      right.appendChild(quoteBody);

      card.appendChild(left);
      card.appendChild(right);
      reviewListEl.appendChild(card);
    }
  }

  function renderProgress(progress) {
    if (!progress) return;
    progCoverageEl.textContent = `${progress.units_assessed} / ${progress.total_units} (${progress.coverage_pct}%)`;
    progAccuracyEl.textContent = `${progress.correct_attempts} / ${progress.total_attempts} (${progress.accuracy_pct}%)`;
    progDueEl.textContent = String(progress.due_count || 0);

    const recent = progress.recent_attempts || [];
    if (recent.length === 0) {
      testHistoryEl.classList.add("hidden");
      testHistoryEl.innerHTML = "";
      return;
    }

    testHistoryEl.classList.remove("hidden");
    testHistoryEl.innerHTML = "";
    const heading = document.createElement("h3");
    heading.textContent = "Recent test attempts";
    testHistoryEl.appendChild(heading);

    const ul = document.createElement("ul");
    ul.className = "history-list";
    for (const attempt of recent) {
      const li = document.createElement("li");
      const left = document.createElement("span");
      left.textContent = `${formatTimestamp(attempt.submitted_at)} · ${
        attempt.mode === "due" ? "Revision" : "All approved"
      }`;
      const right = document.createElement("span");
      right.textContent = `${attempt.correct_count} / ${attempt.attempted_count} (${attempt.accuracy_pct}%)`;
      li.appendChild(left);
      li.appendChild(right);
      ul.appendChild(li);
    }
    testHistoryEl.appendChild(ul);
  }

  async function fetchProgress() {
    const params = new URLSearchParams();
    if (testDocFilter) params.set("document_id", testDocFilter);
    try {
      const res = await fetch(`/api/progress?${params.toString()}`);
      if (!res.ok) return;
      renderProgress(await res.json());
    } catch (_err) {
      // Ignore progress fetch failure
    }
  }

  function loadTestPreviewMessage() {
    testAreaEl.innerHTML = "";
    const empty = document.createElement("div");
    empty.className = "card empty-state";
    const h2 = document.createElement("h2");
    h2.textContent = "Ready to test your approved questions";
    const p = document.createElement("p");
    p.textContent =
      "Choose All approved or Due for revision and click Start Test. Pending and rejected questions are never included.";
    empty.appendChild(h2);
    empty.appendChild(p);
    testAreaEl.appendChild(empty);
  }

  function formatDueDate(isoString) {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString();
  }

  async function startTest() {
    clearElementBanner(testBannerEl);
    testModeAllBtn.classList.toggle("active", testMode === "all");
    testModeDueBtn.classList.toggle("active", testMode === "due");

    const params = new URLSearchParams();
    if (testDocFilter) params.set("document_id", testDocFilter);
    params.set("mode", testMode);

    const res = await fetch(`/api/test/questions?${params.toString()}`);
    if (!res.ok) {
      showElementBanner(testBannerEl, "Failed to load approved test questions.", "error");
      return;
    }
    const data = await res.json();
    testQuestions = data.questions || [];
    testAreaEl.innerHTML = "";

    if (testQuestions.length === 0) {
      const empty = document.createElement("div");
      empty.className = "card empty-state";
      const h2 = document.createElement("h2");
      h2.textContent =
        testMode === "due"
          ? "No questions are due for revision right now"
          : "No approved questions available";
      const p = document.createElement("p");
      p.textContent =
        testMode === "due"
          ? "Great job! Switch to All approved or come back when a revision is due."
          : "Go to the Review Queue tab and approve at least one question before starting a test.";
      empty.appendChild(h2);
      empty.appendChild(p);
      testAreaEl.appendChild(empty);
      return;
    }

    const answerGetters = [];
    const resultSlots = [];

    testQuestions.forEach((q, idx) => {
      const card = document.createElement("article");
      card.className = "card";
      card.style.padding = "16px 18px";

      const meta = document.createElement("div");
      meta.className = "question-meta";
      const num = document.createElement("span");
      num.className = "badge badge-info";
      num.textContent = `Q${idx + 1}`;
      const src = document.createElement("span");
      src.className = "badge badge-neutral";
      src.textContent = `Page ${q.page_number} · Unit ${q.unit_index}${
        q.filename ? ` · ${q.filename}` : ""
      }`;
      meta.appendChild(num);
      meta.appendChild(src);

      if (q.is_due) {
        const dueBadge = document.createElement("span");
        dueBadge.className = "badge badge-pending";
        dueBadge.textContent = "Due for revision";
        meta.appendChild(dueBadge);
      } else if (q.interval_days) {
        const intBadge = document.createElement("span");
        intBadge.className = "badge badge-neutral";
        intBadge.textContent = `Interval: ${q.interval_days}d`;
        meta.appendChild(intBadge);
      }

      card.appendChild(meta);

      const qText = document.createElement("p");
      qText.className = "question-text";
      qText.textContent = q.question_text;
      card.appendChild(qText);

      if (q.question_type === "mcq" && Array.isArray(q.options) && q.options.length > 0) {
        const list = document.createElement("div");
        list.style.display = "flex";
        list.style.flexDirection = "column";
        list.style.gap = "6px";
        list.style.marginBottom = "10px";
        const name = `test_q_${q.id}`;
        q.options.forEach((opt) => {
          const label = document.createElement("label");
          label.className = "test-option-label";
          const radio = document.createElement("input");
          radio.type = "radio";
          radio.name = name;
          radio.value = opt;
          const span = document.createElement("span");
          span.textContent = opt;
          label.appendChild(radio);
          label.appendChild(span);
          list.appendChild(label);
        });
        card.appendChild(list);
        answerGetters.push(() => {
          const chosen = card.querySelector(`input[name="${name}"]:checked`);
          return chosen ? chosen.value.trim() : "";
        });
      } else {
        const input = document.createElement("input");
        input.type = "text";
        input.className = "test-input";
        input.placeholder = "Type your answer";
        input.style.marginBottom = "10px";
        card.appendChild(input);
        answerGetters.push(() => input.value.trim());
      }

      const resultSlot = document.createElement("div");
      card.appendChild(resultSlot);
      resultSlots.push(resultSlot);

      testAreaEl.appendChild(card);
    });

    const submitWrap = document.createElement("div");
    const submitBtn = document.createElement("button");
    submitBtn.type = "button";
    submitBtn.className = "btn btn-primary";
    submitBtn.textContent = "Submit & Grade Test";
    submitBtn.addEventListener("click", async () => {
      submitBtn.disabled = true;
      submitBtn.textContent = "Grading...";

      try {
        const payload = {
          document_id: testDocFilter ? Number(testDocFilter) : null,
          mode: testMode,
          answers: testQuestions.map((q, idx) => ({
            question_id: q.id,
            user_answer: answerGetters[idx](),
          })),
        };
        const submitRes = await fetch("/api/test/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const graded = await submitRes.json();
        if (!submitRes.ok) {
          showElementBanner(testBannerEl, graded.detail || "Grading failed.", "error");
          submitBtn.disabled = false;
          submitBtn.textContent = "Submit & Grade Test";
          return;
        }

        graded.results.forEach((result, idx) => {
          const slot = resultSlots[idx];
          slot.innerHTML = "";
          const box = document.createElement("div");
          box.className = result.is_correct ? "test-result-ok" : "test-result-wrong";

          const line = document.createElement("p");
          line.style.margin = "0 0 6px";
          line.textContent = result.is_correct
            ? `Correct! Answer: ${result.correct_answer}`
            : `Incorrect. Your answer: "${result.user_answer || "(blank)"}" · Correct answer: ${result.correct_answer}`;

          const quote = document.createElement("div");
          quote.className = "quote-box";
          const quoteLabel = document.createElement("span");
          quoteLabel.className = "quote-label";
          quoteLabel.textContent = `Source · Page ${result.page_number} · ${result.filename}`;
          const quoteBody = document.createElement("span");
          quoteBody.textContent = `"${result.supporting_quote}"`;
          quote.appendChild(quoteLabel);
          quote.appendChild(quoteBody);

          const rev = document.createElement("span");
          rev.className = "revision-pill";
          const dayLabel = result.interval_days === 1 ? "day" : "days";
          rev.textContent = `Next revision in ${result.interval_days} ${dayLabel} (${formatDueDate(
            result.next_due_at
          )})`;

          box.appendChild(line);
          box.appendChild(quote);
          box.appendChild(rev);
          slot.appendChild(box);
        });

        renderProgress(graded.progress);
        showElementBanner(
          testBannerEl,
          `This test: ${graded.correct_count} / ${graded.attempted_count} (${graded.test_accuracy_pct}%) · Overall Coverage: ${graded.progress.units_assessed}/${graded.progress.total_units} (${graded.progress.coverage_pct}%) · Overall Accuracy: ${graded.progress.correct_attempts}/${graded.progress.total_attempts} (${graded.progress.accuracy_pct}%)`,
          "success"
        );
        submitBtn.textContent = "Graded";
      } catch (_err) {
        showElementBanner(testBannerEl, "Network error while submitting test.", "error");
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit & Grade Test";
      }
    });
    submitWrap.appendChild(submitBtn);
    testAreaEl.appendChild(submitWrap);
  }

  async function loadDocument(docId) {
    clearBanner();
    clearGenBanner();
    const res = await fetch(`/api/documents/${docId}`);
    if (!res.ok) {
      showBanner("Could not load that document.", "error");
      return;
    }
    currentDoc = await res.json();
    flaggedOnly = false;
    renderDocumentList();
    renderCurrentDocument();
  }

  dropzone.addEventListener("click", () => pdfInput.click());
  dropzone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pdfInput.click();
    }
  });

  pdfInput.addEventListener("change", () => {
    setSelectedFile(pdfInput.files[0] || null);
  });

  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("drag-over");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("drag-over");
  });

  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("drag-over");
    const file = event.dataTransfer.files[0];
    if (file) {
      pdfInput.value = "";
      setSelectedFile(file);
    }
  });

  uploadForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!selectedFile) return;

    clearBanner();
    uploadBtn.disabled = true;
    uploadBtn.textContent = "Extracting...";

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      const payload = await res.json();
      if (!res.ok) {
        showBanner(payload.detail || "Upload failed.", "error");
        return;
      }

      currentDoc = payload;
      flaggedOnly = false;
      pdfInput.value = "";
      setSelectedFile(null);

      await fetchDocuments();
      renderCurrentDocument();
      showBanner(
        `Extracted ${payload.page_count} page(s). ${payload.flagged_count} flagged as needing manual check.`,
        "success"
      );
    } catch (_err) {
      showBanner("Network error while uploading the PDF.", "error");
    } finally {
      uploadBtn.textContent = "Extract Text";
      uploadBtn.disabled = !selectedFile;
    }
  });

  filterAllBtn.addEventListener("click", () => {
    flaggedOnly = false;
    renderCurrentDocument();
  });

  filterFlaggedBtn.addEventListener("click", () => {
    flaggedOnly = true;
    renderCurrentDocument();
  });

  generateBtn.addEventListener("click", () => runGeneration(null));

  themeToggleBtn.addEventListener("click", toggleTheme);
  tabMapBtn.addEventListener("click", () => switchTab("map"));
  tabExtractBtn.addEventListener("click", () => switchTab("extract"));
  tabReviewBtn.addEventListener("click", () => switchTab("review"));
  tabTestBtn.addEventListener("click", () => switchTab("test"));
  function openEnvModal() {
    envModalEl.classList.remove("hidden");
    llmStatusPillEl.setAttribute("aria-expanded", "true");
    envModalCloseBtn.focus();
  }

  function closeEnvModal() {
    envModalEl.classList.add("hidden");
    llmStatusPillEl.setAttribute("aria-expanded", "false");
  }

  async function uploadPdfFromEmptyState(file) {
    clearElementBanner(mapUploadBannerEl);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      showElementBanner(mapUploadBannerEl, "Please choose a .pdf file.", "error");
      return;
    }

    mapUploadCtaBtn.disabled = true;
    const span = mapUploadCtaBtn.querySelector("span");
    if (span) span.textContent = "Extracting…";

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok) {
        showElementBanner(mapUploadBannerEl, payload.detail || "Upload failed.", "error");
        return;
      }

      mapPdfInputEl.value = "";
      currentDoc = payload;
      mapDocId = payload.id;
      selectedTilePage = null;
      zoomedTilePage = null;
      await loadLivingBookMap(payload.id);
    } catch (_err) {
      showElementBanner(mapUploadBannerEl, "Network error while uploading PDF.", "error");
    } finally {
      mapUploadCtaBtn.disabled = false;
      if (span) span.textContent = "Upload PDF";
    }
  }

  mapRetryBtn.addEventListener("click", () => loadLivingBookMap(mapDocId));
  mapUploadCtaBtn.addEventListener("click", () => mapPdfInputEl.click());
  mapPdfInputEl.addEventListener("change", () => {
    const file = mapPdfInputEl.files[0];
    if (file) uploadPdfFromEmptyState(file);
  });
  mapDropzoneEl.addEventListener("dragover", (event) => {
    event.preventDefault();
    mapDropzoneEl.classList.add("drag-over");
  });
  mapDropzoneEl.addEventListener("dragleave", () => {
    mapDropzoneEl.classList.remove("drag-over");
  });
  mapDropzoneEl.addEventListener("drop", (event) => {
    event.preventDefault();
    mapDropzoneEl.classList.remove("drag-over");
    const file = event.dataTransfer.files[0];
    if (file) uploadPdfFromEmptyState(file);
  });
  llmStatusPillEl.addEventListener("click", openEnvModal);
  envModalCloseBtn.addEventListener("click", closeEnvModal);
  envModalEl.addEventListener("click", (event) => {
    if (event.target === envModalEl) closeEnvModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !envModalEl.classList.contains("hidden")) {
      closeEnvModal();
    }
  });
  mapDocSelectEl.addEventListener("change", () => {
    mapDocId = Number(mapDocSelectEl.value);
    selectedTilePage = null;
    zoomedTilePage = null;
    loadLivingBookMap(mapDocId);
  });
  zoomBackBtn.addEventListener("click", closePageZoom);

  reviewDocFilterEl.addEventListener("change", () => {
    reviewDocFilter = reviewDocFilterEl.value;
    editingQuestionId = null;
    fetchReviewQuestions();
  });

  rFilterAllBtn.addEventListener("click", () => {
    reviewStatusFilter = "all";
    editingQuestionId = null;
    fetchReviewQuestions();
  });
  rFilterPendingBtn.addEventListener("click", () => {
    reviewStatusFilter = "pending";
    editingQuestionId = null;
    fetchReviewQuestions();
  });
  rFilterApprovedBtn.addEventListener("click", () => {
    reviewStatusFilter = "approved";
    editingQuestionId = null;
    fetchReviewQuestions();
  });
  rFilterRejectedBtn.addEventListener("click", () => {
    reviewStatusFilter = "rejected";
    editingQuestionId = null;
    fetchReviewQuestions();
  });

  testDocFilterEl.addEventListener("change", () => {
    testDocFilter = testDocFilterEl.value;
    fetchProgress();
  });
  testModeAllBtn.addEventListener("click", () => {
    testMode = "all";
    testModeAllBtn.classList.add("active");
    testModeDueBtn.classList.remove("active");
  });
  testModeDueBtn.addEventListener("click", () => {
    testMode = "due";
    testModeAllBtn.classList.remove("active");
    testModeDueBtn.classList.add("active");
  });
  startTestBtn.addEventListener("click", () => startTest());

  deleteBtn.addEventListener("click", async () => {
    if (!currentDoc) return;
    const confirmed = window.confirm(`Delete "${currentDoc.filename}" from local storage?`);
    if (!confirmed) return;

    const res = await fetch(`/api/documents/${currentDoc.id}`, { method: "DELETE" });
    if (!res.ok) {
      showBanner("Failed to delete document.", "error");
      return;
    }

    currentDoc = null;
    clearGenBanner();
    await fetchDocuments();
    await refreshPendingBadge();
    renderCurrentDocument();
    showBanner("Document deleted.", "success");
  });

  applyThemeUI();
  fetchConfigStatus();
  refreshPendingBadge();
  loadLivingBookMap();
})();
