// src/MedicationRepeater.jsx
import React from "react";
import "./PharmacistFormPage.css"; // re-use your existing styles

const VACCINE_OPTIONS = [
  "Chickenpox Vaccine",
  "Cholera Vaccine",
  "Diptheria, Polio, Tetanus Vaccine",
  "Hep A Adult Vaccine",
  "Hep A Paediatric Vaccine",
  "Hep B Paediatric Vaccine",
  "Hep B Vaccine",
  "Japanese Encephalitis Vaccine",
  "Meningitis ACWY Vaccine",
  "Rabies Vaccine",
  "Tick Bourne Encephalitis",
  "Twinrix (Hep A&B)",
  "Typhoid",
  "Typhoid Caps",
  "Yellow Fever",
  "Pneumonia",
  "Shingles",
  "HPV",
  "Meningitis vaccine",
  "Atovaquone/ Proguanil",
  "Malarone (12)",
  "Lariam",
  "Doxycycline (50)",
  "dengue vaccine",
  "Chickengunya",
  "MMR vaccine",
];

const blankItem = (mode) => ({
  name: "",
  brand: "",
  indication: "",
  batchNumber: "",
  expiry: "",
  dateGiven: "",
  quantity: "",
  dosage: "",
  strength: "",
  doseNumber: "",
  site: "", // Administration site
  _mode: mode || "vaccine",
});

export default function MedicationRepeater({
  value = [],
  onChange,
  mode = "vaccine", // "vaccine" | "drug"
  label = "Drugs prescribed",
  // visibility toggles (these are *suggestions*, we’ll enforce logic below)
  showBatch = mode === "vaccine",
  showExpiry = mode === "vaccine",
  showDateGiven = true,
  showStrength = mode === "drug",
  showQuantity = true,
  showDosage = true,
  showBrand = mode === "vaccine",
  showIndication = mode === "vaccine",
  showSite = mode === "vaccine",
  showDoseNumber = false,
  options = null,
  placeholders = {},
  dateLabel = mode === "drug" ? "Date" : "Date Given",
}) {
  const items = Array.isArray(value) ? value : [];
  const dropdownOptions = options || VACCINE_OPTIONS;

  // 🔒 Enforce behaviour based on mode
  const isVaccine = mode === "vaccine";
  const effectiveShowQuantity = isVaccine ? false : showQuantity;
  const effectiveShowDosage = isVaccine ? false : showDosage;
  const effectiveShowSite = isVaccine ? true : showSite;

  const update = (idx, patch) => {
    const next = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    onChange?.(next);
  };

  const add = () => onChange?.([...items, blankItem(mode)]);
  const remove = (idx) => onChange?.(items.filter((_, i) => i !== idx));

  return (
    <div className="repeater">
      <h3 className="section-title">{label}</h3>

      {items.map((it, idx) => (
        <div key={idx} className="repeater-row">
          {/* Drug/Vaccine name */}
          <div className="field">
            <div className="label">Drug/Vaccine</div>

            {isVaccine ? (
              <>
                <input
                  className="input"
                  list={`vaccine-options-${idx}`}
                  value={it.name || ""}
                  onChange={(e) => update(idx, { name: e.target.value })}
                  placeholder="Select or type vaccine..."
                />
                <datalist id={`vaccine-options-${idx}`}>
                  {dropdownOptions.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              </>
            ) : (
              <input
                className="input"
                value={it.name || ""}
                onChange={(e) => update(idx, { name: e.target.value })}
                placeholder={placeholders.name || "e.g. Amoxicillin"}
              />
            )}
          </div>

          {showBrand && (
            <div className="field">
              <div className="label">Brand Name</div>
              <input
                className="input"
                value={it.brand || ""}
                onChange={(e) => update(idx, { brand: e.target.value })}
                placeholder={
                  placeholders.brand ||
                  (isVaccine ? "e.g. Pfizer Comirnaty" : "Brand (optional)")
                }
              />
            </div>
          )}

          {showDoseNumber && (
            <div className="field">
              <div className="label">Dose Number</div>
              <input
                className="input"
                value={it.doseNumber || ""}
                onChange={(e) => update(idx, { doseNumber: e.target.value })}
                placeholder={placeholders.doseNumber || "e.g. Dose 2, Booster"}
              />
            </div>
          )}

          {showBatch && (
            <div className="field">
              <div className="label">Batch No</div>
              <input
                className="input"
                value={it.batchNumber || ""}
                onChange={(e) => update(idx, { batchNumber: e.target.value })}
                placeholder={placeholders.batchNumber || "Batch No"}
              />
            </div>
          )}

          {showExpiry && (
            <div className="field">
              <div className="label">Expiry</div>
              <input
                className="input"
                type="date"
                value={it.expiry || ""}
                onChange={(e) => update(idx, { expiry: e.target.value })}
              />
            </div>
          )}

          {showDateGiven && (
            <div className="field">
              <div className="label">{dateLabel}</div>
              <input
                className="input"
                type="date"
                value={it.dateGiven || ""}
                onChange={(e) => update(idx, { dateGiven: e.target.value })}
              />
            </div>
          )}

          {showStrength && !isVaccine && (
            <div className="field">
              <div className="label">Strength</div>
              <input
                className="input"
                value={it.strength || ""}
                onChange={(e) => update(idx, { strength: e.target.value })}
                placeholder={placeholders.strength || "e.g. 500mg"}
              />
            </div>
          )}

          {/* Administration site (vaccines) */}
          {effectiveShowSite && (
            <div className="field">
              <div className="label">Administration site</div>
              <select
                className="input"
                value={it.site || ""}
                onChange={(e) => update(idx, { site: e.target.value })}
              >
                <option value="">Select site</option>
                <option value="Oral">Oral</option>
                <option value="Right deltoid">Right deltoid</option>
                <option value="Left deltoid">Left deltoid</option>
              </select>
            </div>
          )}

          {/* Quantity – forced OFF for vaccines */}
          {effectiveShowQuantity && (
            <div className="field">
              <div className="label">Quantity</div>
              <input
                className="input"
                type="number"
                min="0"
                value={it.quantity || ""}
                onChange={(e) => update(idx, { quantity: e.target.value })}
              />
            </div>
          )}

          {/* Dosage – forced OFF for vaccines */}
          {effectiveShowDosage && (
            <div className="field">
              <div className="label">Dosage</div>
              <input
                className="input"
                value={it.dosage || ""}
                onChange={(e) => update(idx, { dosage: e.target.value })}
                placeholder={placeholders.dosage || "e.g. 1 cap TDS 5 days"}
              />
            </div>
          )}

          {showIndication && (
            <div className="field">
              <div className="label">Indication / What it is treating</div>
              <input
                className="input"
                value={it.indication || ""}
                onChange={(e) => update(idx, { indication: e.target.value })}
                placeholder={
                  placeholders.indication ||
                  "e.g. Flu prevention, Travel to India – Typhoid"
                }
              />
            </div>
          )}

          <button
            type="button"
            className="link danger"
            onClick={() => remove(idx)}
          >
            Remove
          </button>
        </div>
      ))}

      <button type="button" className="btn btn--primary" onClick={add}>
        + Add Another {mode === "vaccine" ? "Vaccine" : "Drug"}
      </button>
    </div>
  );
}
