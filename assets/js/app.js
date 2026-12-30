
/*
 * Code2Print
 * GitHub Pages: Frontend and PDF generation
 * Google Apps Script: Gmail delivery only
 */

(() => {
  "use strict";

  const APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbznm1y8Q0tBMgQZJZJQ98xapnN-kklQK2wpr-FRdXiKlKFT1X48CiNaAieMpTHV1QXxSQ/exec";

  const form = document.getElementById("practicalForm");
  const codeInput = document.getElementById("code");
  const statusEl = document.getElementById("status");
  const lineCount = document.getElementById("lineCount");
  const downloadBtn = document.getElementById("downloadBtn");
  const sendBtn = document.getElementById("sendBtn");
  const bridgeForm = document.getElementById("emailBridge");
  const bridgePayload = document.getElementById("bridgePayload");

  let pendingRequestId = null;
  let responseTimer = null;

  // Check required HTML elements
  if (
    !form || !codeInput || !statusEl ||
    !downloadBtn || !sendBtn ||
    !bridgeForm || !bridgePayload
  ) {
    console.error("Code2Print: Required HTML elements are missing.");
    return;
  }

  const value = id =>
    document.getElementById(id).value.trim();

  function setStatus(message, type = "") {
    statusEl.textContent = message;
    statusEl.className = "status " + type;
  }

  function collectData() {
    return {
      studentName: value("studentName"),
      rollNumber: value("rollNumber"),
      email: value("email"),
      code: codeInput.value,
      output: value("output")
    };
  }

  function validate() {
    if (!form.reportValidity()) return false;

    const data = collectData();

    if (!data.code.trim()) {
      setStatus("Please enter your source code.", "error");
      codeInput.focus();
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      setStatus("Enter a valid Gmail address.", "error");
      document.getElementById("email").focus();
      return false;
    }

    return true;
  }

  // PDF generation
  function createPdfBlob(data) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      throw new Error("PDF library not loaded. Refresh the page.");
    }

    const { jsPDF } = window.jspdf;

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true
    });

    const left = 15;
    const right = 195;
    const width = right - left;
    let y = 15;

    // College heading
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);

    doc.text(
      "DR. VITHALRAO VIKHE PATIL COLLEGE",
      105, y,
      { align: "center" }
    );

    y += 6;

    doc.setFontSize(11);

    doc.text(
      "OF ENGINEERING, AHILYANAGAR",
      105, y,
      { align: "center" }
    );

    // Student details
    y += 8;

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");

    doc.text("Name: " + data.studentName, left, y);

    doc.text(
      "Roll No.: " + data.rollNumber,
      right, y,
      { align: "right" }
    );

    y += 6;
    doc.line(left, y, right, y);

    // Code and output sections
    function addContent(title, content) {
      y += 6;

      if (y > 275) {
        doc.addPage();
        y = 15;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text(title, left, y);

      y += 5;

      doc.setFont("courier", "normal");
      doc.setFontSize(8);

      const lines = doc.splitTextToSize(
        String(content || "Not provided"),
        width - 4
      );

      lines.forEach(line => {
        if (y > 280) {
          doc.addPage();
          y = 15;
        }

        doc.text(line, left + 2, y);
        y += 4;
      });
    }

    addContent("SOURCE CODE", data.code);
    addContent("OUTPUT", data.output);

    return doc.output("blob");
  }

  function safeFileName(data) {
    return (
      "Code2Print_" + data.rollNumber
    ).replace(/[^a-z0-9_-]/gi, "_") + ".pdf";
  }

  // Download PDF
  function downloadPdf() {
    if (!validate()) return;

    try {
      const data = collectData();
      const blob = createPdfBlob(data);
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = safeFileName(data);

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1500);

      setStatus("PDF downloaded successfully.", "success");

    } catch (error) {
      setStatus(error.message, "error");
    }
  }

  // Convert PDF to Base64
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        const result = String(reader.result || "");
        resolve(result.split(",")[1]);
      };

      reader.onerror = () =>
        reject(new Error("Unable to prepare PDF."));

      reader.readAsDataURL(blob);
    });
  }

  function finishSending() {
    clearTimeout(responseTimer);
    sendBtn.disabled = false;
    downloadBtn.disabled = false;
  }

  // Send PDF to Gmail
  async function sendPdf(event) {
    event.preventDefault();

    if (pendingRequestId) return;
    if (!validate()) return;

    if (!APPS_SCRIPT_URL) {
      setStatus("Apps Script URL is missing.", "error");
      return;
    }

    sendBtn.disabled = true;
    downloadBtn.disabled = true;

    try {
      const data = collectData();

      setStatus("Generating PDF...");

      const pdfBlob = createPdfBlob(data);

      setStatus("Preparing email attachment...");

      const base64 = await blobToBase64(pdfBlob);

      const requestId =
        window.crypto && crypto.randomUUID
          ? crypto.randomUUID()
          : String(Date.now()) +
            Math.random().toString(16).slice(2);

      pendingRequestId = requestId;

      bridgePayload.value = JSON.stringify({
        requestId: requestId,
        email: data.email,
        studentName: data.studentName,
        rollNumber: data.rollNumber,
        fileName: safeFileName(data),
        pdfBase64: base64
      });

      bridgeForm.action = APPS_SCRIPT_URL;

      setStatus("Sending PDF to Gmail. Please wait...");

      // Start timeout before submitting
      responseTimer = setTimeout(() => {
        if (pendingRequestId === requestId) {
          pendingRequestId = null;
          finishSending();

          setStatus(
            "No confirmation received. Check your Gmail before retrying.",
            "error"
          );
        }
      }, 90000);

      bridgeForm.submit();

    } catch (error) {
      pendingRequestId = null;
      finishSending();
      setStatus(error.message || "Unable to send PDF.", "error");
    }
  }

  // Apps Script response
  window.addEventListener("message", event => {
    if (!event.data) return;

    if (event.data.type !== "CODE2PRINT_RESULT") return;

    if (
      !pendingRequestId ||
      event.data.requestId !== pendingRequestId
    ) return;

    pendingRequestId = null;
    finishSending();

    if (event.data.success) {
      setStatus(
        "PDF emailed successfully to " +
        event.data.email,
        "success"
      );
    } else {
      setStatus(
        event.data.message || "Email delivery failed.",
        "error"
      );
    }
  });

  // Source code line counter
  codeInput.addEventListener("input", () => {
    const count = codeInput.value
      ? codeInput.value.split("\n").length
      : 1;

    lineCount.textContent =
      count + (count === 1 ? " line" : " lines");
  });

  downloadBtn.addEventListener("click", downloadPdf);
  form.addEventListener("submit", sendPdf);

})();
