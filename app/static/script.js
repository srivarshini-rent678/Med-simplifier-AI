// ==========================================================================
// MedSimplifier Pro — Clinical Frontend Controller & Voice Engine
// ==========================================================================

let currentTab = 'image';
let currentExplanation = '';
let isSpeaking = false;

const PRESETS = {
  major: `Rx
1. Tab Warfarin 5mg OD
2. Tab Ecosprin 75mg HS
3. Tab Atorva 10mg HS`,
  moderate: `Rx
1. Tab Metformin 500mg BD
2. Tab Cifran 500mg BD
3. Cap Pan-D 40mg OD`,
  safe: `Rx
1. Tab Dolo 650mg TDS
2. Cap Pan-D 40mg OD
3. Tab Cetzine 10mg HS`,
  full: `Rx
1. Tab Warfarin 5mg OD
2. Tab Ecosprin 75mg HS
3. Tab Metformin 500mg BD
4. Cap Azithral 500mg OD x 3 days
5. Tab Atorva 10mg HS`
};

// 1-Click Preset Runner
function loadPreset(type) {
  const text = PRESETS[type];
  if (!text) return;
  switchTab('text');
  document.getElementById('textInput').value = text;
  showToast(`Loaded clinical benchmark: ${type.toUpperCase()}`);
  analyze();
}

// Switch between Image Upload and Text Editor tabs
function switchTab(tab) {
  currentTab = tab;
  document.getElementById('tab-image').classList.toggle('active', tab === 'image');
  document.getElementById('tab-text').classList.toggle('active', tab === 'text');
  
  const panelImage = document.getElementById('panel-image');
  const panelText = document.getElementById('panel-text');
  
  if (tab === 'image') {
    panelImage.classList.remove('hidden');
    panelText.classList.add('hidden');
  } else {
    panelImage.classList.add('hidden');
    panelText.classList.remove('hidden');
  }
}

// Drag & Drop Configuration
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');

if (dropzone && fileInput) {
  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove('dragover');
    }, false);
  });

  dropzone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length) {
      fileInput.files = files;
      updateFileBadge(files[0].name);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length) {
      updateFileBadge(e.target.files[0].name);
    }
  });
}

function updateFileBadge(name) {
  document.getElementById('dropzoneTitle').textContent = name;
  document.getElementById('dropzoneSub').textContent = 'File attached & calibrated. Click Analyze to process.';
  document.getElementById('dropzoneBadge').textContent = 'Ready for OCR extraction';
}

function clearText() {
  document.getElementById('textInput').value = '';
}

function resetApp() {
  clearText();
  if (fileInput) fileInput.value = '';
  document.getElementById('dropzoneTitle').textContent = 'Drop prescription image or browse';
  document.getElementById('dropzoneSub').textContent = 'Supports JPG, PNG, WEBP & PDF scans • Auto-preprocessing enabled';
  document.getElementById('dropzoneBadge').textContent = 'Sample: sample_rx.png supported';
  document.getElementById('reportActions').style.display = 'none';
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  isSpeaking = false;
  
  document.getElementById('resultsContainer').innerHTML = `
    <div class="empty-state">
      <div class="empty-illustration">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
          <line x1="16" y1="17" x2="8" y2="17"/>
          <polyline points="10 9 9 9 8 9"/>
        </svg>
      </div>
      <h3 class="empty-title">Awaiting Clinical Input</h3>
      <p class="empty-desc">Upload a prescription document or click one of the 1-Click Clinical Benchmarks on the left to trigger the full analysis.</p>
    </div>
  `;
  showToast('Workspace reset');
}

// Markdown formatter for plain-language output
function formatMarkdown(text) {
  if (!text) return '';
  let html = text
    .replace(/^### (.*$)/gim, '<h4 class="md-h4">$1</h4>')
    .replace(/^## (.*$)/gim, '<h3 class="md-h3">$1</h3>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^\s*-\s+(.*$)/gim, '<li class="md-li">$1</li>')
    .replace(/---/g, '<hr class="md-hr">')
    .replace(/\n\n/g, '<br>')
    .replace(/\n/g, '<br>');
  return html;
}

// Main Pipeline Executor
async function analyze() {
  const container = document.getElementById('resultsContainer') || document.getElementById('results');
  const btn = document.getElementById('submitBtn');
  if (btn) btn.disabled = true;

  // Show Multi-Step Clinical Stepper Loading State
  if (container) {
    container.innerHTML = `
    <div class="loading-stepper">
      <div class="stepper-spinner"></div>
      <div class="stepper-title">Executing Clinical Safety Pipeline</div>
      <div class="steps-list">
        <div class="step-item completed">
          <div class="step-item-icon">✓</div>
          <div>Image / Document Preprocessing & Normalization</div>
        </div>
        <div class="step-item active" id="step-ner">
          <div class="step-item-icon">●</div>
          <div>Deterministic NER: Fuzzy Brand-to-Generic Mapping</div>
        </div>
        <div class="step-item" id="step-ddi">
          <div class="step-item-icon">○</div>
          <div>Pairwise Drug-Drug Interaction Matrix Check</div>
        </div>
        <div class="step-item" id="step-llm">
          <div class="step-item-icon">○</div>
          <div>Plain-Language Patient Safety Synthesis</div>
        </div>
      </div>
    </div>
  `;
  }

  try {
    let res;
    if (currentTab === 'image') {
      const file = fileInput.files[0];
      if (!file) {
        alert('Please choose an image first or select one of the 1-Click Benchmarks.');
        btn.disabled = false;
        resetApp();
        return;
      }
      const formData = new FormData();
      formData.append('file', file);
      res = await fetch('/api/analyze/image', { method: 'POST', body: formData });
    } else {
      const text = document.getElementById('textInput').value.trim();
      if (!text) {
        alert('Please enter prescription text or click one of the 1-Click Benchmarks.');
        btn.disabled = false;
        resetApp();
        return;
      }
      res = await fetch('/api/analyze/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
    }

    if (!res.ok) {
      throw new Error(`Clinical pipeline error (HTTP ${res.status})`);
    }

    const data = await res.json();
    currentExplanation = data.explanation;
    renderResults(data);
    document.getElementById('reportActions').style.display = 'flex';
  } catch (err) {
    container.innerHTML = `
      <div class="report-card" style="border-color: var(--rose-border); background: var(--rose-bg);">
        <div class="report-section-title" style="color: #fda4af;">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span>Pipeline Exception</span>
        </div>
        <p style="font-size: 0.88rem; color: #fecdd3; margin-top: 8px;">${err.message}</p>
      </div>
    `;
  } finally {
    btn.disabled = false;
  }
}

// Render Results Dashboard
function renderResults(data) {
  const container = document.getElementById('resultsContainer') || document.getElementById('results');
  if (!container) return;
  let html = `<div class="results-stack">`;

  // 1. Overall Safety Status Banner
  const hasMajor = data.interactions.some(i => i.severity.toLowerCase() === 'major');
  const hasModerate = data.interactions.some(i => i.severity.toLowerCase() === 'moderate');

  if (hasMajor) {
    html += `
      <div class="risk-banner major">
        <div class="risk-icon-box">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            <line x1="12" y1="9" x2="12" y2="13"/>
            <line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </div>
        <div>
          <div class="risk-title">Critical Drug Interaction Alert</div>
          <div class="risk-desc">Major contraindication or high-risk interaction identified in this prescription. Physician verification strongly recommended before dispensing.</div>
        </div>
      </div>
    `;
  } else if (hasModerate) {
    html += `
      <div class="risk-banner moderate">
        <div class="risk-icon-box">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
        </div>
        <div>
          <div class="risk-title">Moderate Drug Interaction Flagged</div>
          <div class="risk-desc">Potential additive effects or altered absorption detected between co-prescribed molecules. Routine monitoring recommended.</div>
        </div>
      </div>
    `;
  } else {
    html += `
      <div class="risk-banner safe">
        <div class="risk-icon-box">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            <polyline points="9 12 11 14 15 10"/>
          </svg>
        </div>
        <div>
          <div class="risk-title">Safety Cleared — No Severe Adverse Interactions</div>
          <div class="risk-desc">No documented major drug-drug interactions found among the detected medicines in our reference database.</div>
        </div>
      </div>
    `;
  }

  // 2. Detected Medicines Breakdown
  html += `
    <div class="report-card">
      <div class="report-section-header">
        <div class="report-section-title">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/>
            <path d="m8.5 8.5 7 7"/>
          </svg>
          <span>Extracted Medications</span>
        </div>
        <span class="badge-counter">${data.entities.length} Detected</span>
      </div>
      <div class="meds-grid">
  `;

  if (data.entities.length === 0) {
    html += `<div style="color: var(--text-muted); font-size: 0.85rem;">No recognizable medicines detected. Try pasting standard prescription text.</div>`;
  } else {
    for (const e of data.entities) {
      html += `
        <div class="med-card">
          <div class="med-card-top">
            <span class="med-name">${e.drug_mention}</span>
            <span class="med-generic">${e.generic}</span>
          </div>
          <div class="med-specs">
            ${e.dosage ? `<span class="spec-pill">Dose: ${e.dosage}</span>` : ''}
            ${e.frequency ? `<span class="spec-pill">Freq: ${e.frequency}</span>` : ''}
          </div>
          <div class="med-class">${e.info.class || 'Medicinal Agent'}</div>
          <div class="med-plain">${e.info.plain || 'Details stored in clinical reference.'}</div>
          ${e.info.typical_use ? `<div class="med-usage">Typical Indication: ${e.info.typical_use}</div>` : ''}
        </div>
      `;
    }
  }
  html += `</div></div>`;

  // 3. Drug-Drug Interaction Check
  html += `
    <div class="report-card">
      <div class="report-section-header">
        <div class="report-section-title">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          <span>Pairwise Interaction Matrix</span>
        </div>
        <span class="badge-counter">${data.interactions.length} Flagged</span>
      </div>
      <div class="interactions-list">
  `;

  if (data.interactions.length === 0) {
    html += `
      <div class="interaction-item" style="background: rgba(16, 185, 129, 0.08); border: 1px solid var(--emerald-border);">
        <div class="interaction-item-header">
          <span style="font-weight: 700; color: #a7f3d0; font-size: 0.9rem;">✅ Fully Cleared</span>
          <span class="severity-pill" style="background: rgba(16,185,129,0.2); color: #6ee7b7;">Safe</span>
        </div>
        <div class="interaction-reason" style="color: #cbd5e1;">All pairwise combinations checked. Zero severe contraindications flagged.</div>
      </div>
    `;
  } else {
    for (const i of data.interactions) {
      const sev = i.severity.toLowerCase();
      html += `
        <div class="interaction-item ${sev}">
          <div class="interaction-item-header">
            <span class="interaction-drugs">${i.drug_a.toUpperCase()} + ${i.drug_b.toUpperCase()}</span>
            <span class="severity-pill ${sev}">${i.severity}</span>
          </div>
          <div class="interaction-reason">${i.reason}</div>
        </div>
      `;
    }
  }
  html += `</div></div>`;

  // 4. Patient-Empathetic Plain-Language Explanation
  html += `
    <div class="report-card">
      <div class="report-section-header">
        <div class="report-section-title">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          <span>Plain-Language Patient Safety Summary</span>
        </div>
      </div>
      <div class="explanation-body">
        ${formatMarkdown(data.explanation)}
      </div>
      <div class="disclaimer-box">
        ⚖️ <strong>Regulatory Note:</strong> MedSimplifier Pro is an educational clinical intelligence tool. This analysis is not a substitute for formal diagnostic advice from a registered medical practitioner.
      </div>
    </div>
  `;

  // 5. Raw Traceability Accordion
  html += `
    <div class="report-card">
      <button type="button" class="accordion-toggle" onclick="toggleRaw()">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
        <span>Audit Log & Raw Pipeline Text</span>
      </button>
      <div id="rawBox" class="raw-box" style="display: none;">${data.raw_text}</div>
    </div>
  `;

  html += `</div>`;
  container.innerHTML = html;
}

function toggleRaw() {
  const box = document.getElementById('rawBox');
  if (box) {
    box.style.display = box.style.display === 'none' ? 'block' : 'none';
  }
}

// Copy Report to Clipboard
function copyReport() {
  if (!currentExplanation) return;
  navigator.clipboard.writeText(currentExplanation).then(() => {
    showToast('Report copied to clipboard! 📋');
  }).catch(() => {
    showToast('Failed to copy');
  });
}

// Browser Web Speech API for Patient Read-Aloud
function speakExplanation() {
  if (!window.speechSynthesis) {
    showToast('Voice playback not supported in this browser');
    return;
  }

  const label = document.getElementById('speakLabel');

  if (isSpeaking) {
    window.speechSynthesis.cancel();
    isSpeaking = false;
    if (label) label.textContent = 'Read Aloud';
    showToast('Voice stopped');
    return;
  }

  // Strip markdown symbols for natural speech
  const cleanSpeechText = currentExplanation
    .replace(/[#*_\-🔴🟠🟡⚪]/g, '')
    .replace(/\n+/g, '. ');

  const utterance = new SpeechSynthesisUtterance(cleanSpeechText);
  utterance.rate = 0.95; // Gentle, clear speed for patients
  utterance.pitch = 1.0;

  utterance.onend = () => {
    isSpeaking = false;
    if (label) label.textContent = 'Read Aloud';
  };

  utterance.onerror = () => {
    isSpeaking = false;
    if (label) label.textContent = 'Read Aloud';
  };

  window.speechSynthesis.speak(utterance);
  isSpeaking = true;
  if (label) label.textContent = 'Stop Audio';
  showToast('Playing patient voice summary... 🔊');
}

// Toast notification helper
function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, 2800);
}
