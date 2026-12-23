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

  const tabExtractBtn = document.getElementById("tab-extract");
  const tabReviewBtn = document.getElementById("tab-review");
  const tabTestBtn = document.getElementById("tab-test");
  const reviewBadgeEl = document.getElementById("review-badge");
  const viewExtractEl = document.getElementById("view-extract");
  const viewReviewEl = document.getElementById("view-review");
  const viewTestEl = document.getElementById("view-test");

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
  let activeTab = "extract";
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
        llmStatusPillEl.className = "pill pill-ok";
        llmStatusPillEl.title = ".env configured";
      } else {
        llmStatusPillEl.textContent = ".env not configured";
        llmStatusPillEl.className = "pill pill-warn";
        llmStatusPillEl.title = data.message || "Missing API key or model in .env";
      }
    } catch (_err) {
      llmStatusPillEl.textContent = ".env check failed";
      llmStatusPillEl.className = "pill pill-warn";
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

  function switchTab(tab) {
    activeTab = tab;
    tabExtractBtn.classList.toggle("active", tab === "extract");
    tabReviewBtn.classList.toggle("active", tab === "review");
    tabTestBtn.classList.toggle("active", tab === "test");
    viewExtractEl.classList.toggle("hidden", tab !== "extract");
    viewReviewEl.classList.toggle("hidden", tab !== "review");
    viewTestEl.classList.toggle("hidden", tab !== "test");

    if (tab === "review") {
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

  tabExtractBtn.addEventListener("click", () => switchTab("extract"));
  tabReviewBtn.addEventListener("click", () => switchTab("review"));
  tabTestBtn.addEventListener("click", () => switchTab("test"));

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

  fetchConfigStatus();
  refreshPendingBadge();
  fetchDocuments().then(() => {
    if (documentsCache.length > 0 && !currentDoc) {
      loadDocument(documentsCache[0].id);
    }
  });
})();
