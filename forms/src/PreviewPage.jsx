// src/PreviewPage.jsx
import React, {
  useRef,
  useMemo,
  useState,
  useEffect,
  useCallback,
} from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { createRoot } from "react-dom/client";
import { useApp, AppContext } from "./AppContext.jsx";
import templates from "./templates";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import "./PreviewPage.css";
import { savePatientRow, saveFullSubmission } from "./api";
import { isConsultationService } from "./medicationsConfig";
import MedicationRecommendationsPreviewTemplate from "./templates/MedicationRecommendationsPreviewTemplate.jsx";


// 🧩 Template Imports
import TravelConsultationTemplate from "./templates/TravelConsultationTemplate.jsx";
import WeightlossConsultationTemplate from "./templates/WeightLossConsultationTemplate.jsx";
import PrescriptionTemplate from "./templates/PrescriptionTemplate.jsx";
import ConsultationTemplate from "./templates/ConsultationTemplate.jsx";
import PrivatePrescriptionConsultationTemplate from "./templates/PrivatePrescriptionConsultationTemplate.jsx";
import PrivatePrescriptionTemplate from "./templates/PrivatePrescriptionTemplate.jsx";
import MMRTemplate from "./templates/MMRTemplate.jsx";
import MeningitisTemplate from "./templates/MeningitisTemplate.jsx";
import ContraceptionTemplate from "./templates/ContraceptionTemplate.jsx";
import ContraceptionConsultationTemplate from "./templates/ContraceptionConsultationTemplate.jsx";
import ACWYCertificateTemplate from "./templates/ACWYCertificateTemplate.jsx";


import EmployeeAppraisalTemplate from "./templates/EmployeeAppraisalTemplate.jsx";
import StaffFileNoteTemplate from "./templates/StaffFileNoteTemplate.jsx";
import SicknessReviewTemplate from "./templates/SicknessReviewTemplate.jsx";
import FirstWrittenWarningTemplate from "./templates/FirstWrittenWarningTemplate.jsx";
import TeamMeetingTemplate from "./templates/TeamMeetingTemplate.jsx";

/* -------------------------------
   Date helpers
---------------------------------- */

function formatDate(value) {
  if (!value) return "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [y, m, d] = value.split("-").map((v) => v.trim());
    return `${d.padStart(2, "0")}-${m.padStart(2, "0")}-${y}`;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${String(d.getDate()).padStart(2, "0")}-${String(
    d.getMonth() + 1
  ).padStart(2, "0")}-${d.getFullYear()}`;
}

function deepFormatDates(input) {
  if (Array.isArray(input)) return input.map((i) => deepFormatDates(i));
  if (input && typeof input === "object") {
    const out = {};
    for (const [k, v] of Object.entries(input)) {
      const lower = k.toLowerCase();
      const looksLikeDateKey =
        lower === "dob" ||
        lower.includes("date") ||
        lower.includes("expiry") ||
        lower.includes("expire") ||
        /^exp(ir(y|ation)?)?$/.test(lower);
      out[k] =
        looksLikeDateKey && (typeof v === "string" || v instanceof Date)
          ? formatDate(v)
          : deepFormatDates(v);
    }
    return out;
  }
  return input;
}

const formatSlices = (patient, pharm, consultation, branch) => ({
  patientF: deepFormatDates(patient),
  pharmF: deepFormatDates(pharm),
  consultF: deepFormatDates(consultation),
  branchF: deepFormatDates(branch),
});

/* -------------------------------
   Query helpers (robust autodownload)
---------------------------------- */
function parseQueryFromLocation(locationObj) {
  const search = locationObj?.search || "";
  const hash = locationObj?.hash || "";
  let qs = search;
  if (!qs && hash.includes("?")) {
    qs = hash.slice(hash.indexOf("?"));
  }
  return new URLSearchParams(qs);
}

function isAutoDownloadOn(params) {
  const valA = params.get("autoDownload");
  const valB = params.get("autodownload");
  const val = (valA ?? valB ?? "").toString().toLowerCase();
  return val === "true" || val === "1" || val === "yes";
}

/* -------------------------------
   Component
---------------------------------- */

export default function PreviewPage() {
  const {
    patient,
    pharm,
    currentUser,
    branch,
    travelConsultation,
    weightLossConsultation,
    earwaxConsultation,
    covidConsultation,
    b12Consultation,
    fluConsultation,
    mmrConsultation,
    meningitisConsultation,
    perioddelayConsultation,
    privatePrescriptionConsultation,
    employeeAppraisalConsultation,
    staffFileNoteConsultation,
    sicknessReviewConsultation,
    firstWrittenWarningConsultation,
    healthyLivingLogConsultation,
    teamMeetingConsultation,
    weightLossFollowupConsultation,
    contraceptionConsultation,
    travelFollowUpOriginalData,
    weightLossFollowupOriginalData,
    medicationRecommendations,
  } = useApp();

  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const previewRef = useRef();
  const [activeTab, setActiveTab] = useState("form");
  const [savedOnce, setSavedOnce] = useState(false);
  const [saveStatus, setSaveStatus] = useState("idle"); // "idle" | "saving" | "success" | "error"
  const [saveError, setSaveError] = useState("");
  const [autoDownloaded, setAutoDownloaded] = useState(false);

  const Template = templates[id] || templates.b12;

  const serviceTabs = useMemo(() => {
    const tabs = (() => {
      switch (id) {
      case "travel":
        return [
          { key: "form", label: "Form", Comp: Template, pdfName: "travel-form.pdf" },
          { key: "consult", label: "Consultation", Comp: TravelConsultationTemplate, pdfName: "travel-consultation.pdf" },
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: "travel-prescription.pdf" },
        ];
      case "travelFollowUp":
        return [
          { key: "form", label: "Original Form", Comp: templates.travel, pdfName: "travel-follow-up-form.pdf" },
          { key: "consult", label: "Original Consultation", Comp: templates.travelConsultation, pdfName: "travel-follow-up-consultation.pdf" },
          { key: "rx", label: "Travel Follow Up Prescription", Comp: templates.travelFollowUp, pdfName: "travel-follow-up-prescription.pdf" },
        ];
      case "weightloss":
        return [
          { key: "form", label: "Form", Comp: Template, pdfName: "weightloss-form.pdf" },
          { key: "consult", label: "Consultation", Comp: WeightlossConsultationTemplate, pdfName: "weightloss-consultation.pdf" },
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: "weightloss-prescription.pdf" },
        ];
      case "weightlossFollowup":
        return [
          { key: "form", label: "Original Form", Comp: templates.weightloss, pdfName: "weightloss-followup-form.pdf" },
          { key: "consult", label: "Original Consultation", Comp: templates.weightlossConsultation, pdfName: "weightloss-followup-consultation.pdf" },
          { key: "rx", label: "Weight Loss Follow Up Prescription", Comp: templates.weightlossFollowup, pdfName: "weightloss-followup-prescription.pdf" },
        ];
      case "flu":
      case "covid":
      case "b12":
      case "earwax":
        return [
          { key: "form", label: "Form", Comp: Template, pdfName: `${id}-form.pdf` },
          { key: "consult", label: "Consultation", Comp: ConsultationTemplate, pdfName: `${id}-consultation.pdf` },
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: `${id}-prescription.pdf` },
        ];
      case "privateprescription":
        return [
          { key: "form", label: "Form", Comp: PrivatePrescriptionTemplate, pdfName: "privateprescription-form.pdf" },
          { key: "consult", label: "Consultation", Comp: PrivatePrescriptionConsultationTemplate, pdfName: "privateprescription-consultation.pdf" },
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: "privateprescription-prescription.pdf" },
        ];
      case "perioddelay":
        return [
          { key: "form", label: "Form", Comp: Template, pdfName: "perioddelay-form.pdf" },
          { key: "consult", label: "Consultation", Comp: ConsultationTemplate, pdfName: "perioddelay-consultation.pdf" },
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: "perioddelay-prescription.pdf" },
        ];
      case "mmr":
        return [
          { key: "form", label: "Form", Comp: MMRTemplate, pdfName: "mmr-form.pdf" },
          { key: "consult", label: "Consultation", Comp: ConsultationTemplate, pdfName: "mmr-consultation.pdf" },
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: "mmr-prescription.pdf" },
        ];
      case "meningitis":
        return [
          { key: "form", label: "Form", Comp: MeningitisTemplate, pdfName: "meningitis-form.pdf" },
          { key: "consult", label: "Consultation", Comp: ConsultationTemplate, pdfName: "meningitis-consultation.pdf" },
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: "meningitis-prescription.pdf" },
          { key: "acwy-cert", label: "ACWY Certificate", Comp: ACWYCertificateTemplate, pdfName: "acwy-certificate.pdf" },
        ];
      case "contraception":
        return [
          { key: "form", label: "Form", Comp: ContraceptionTemplate, pdfName: "contraception-form.pdf" },
          { key: "consult", label: "Consultation", Comp: ContraceptionConsultationTemplate, pdfName: "contraception-consultation.pdf" },
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: "contraception-prescription.pdf" },
        ];
      case "healthyLivingLog":
        return [
          { key: "form", label: "Signposting Log", Comp: Template, pdfName: "healthy-living-signposting-log.pdf" },
        ];
      case "employeeAppraisal":
        return [
          { key: "form", label: "Appraisal Form", Comp: EmployeeAppraisalTemplate, pdfName: "employee-performance-appraisal.pdf" },
        ];
      case "staffFileNote":
        return [
          { key: "form", label: "Staff File Note", Comp: StaffFileNoteTemplate, pdfName: "staff-file-note.pdf" },
        ];
      case "sicknessReview":
        return [
          { key: "form", label: "Sickness Review", Comp: SicknessReviewTemplate, pdfName: "sickness-review.pdf" },
        ];
      case "firstWrittenWarning":
        return [
          { key: "form", label: "First Written Warning", Comp: FirstWrittenWarningTemplate, pdfName: "first-written-warning.pdf" },
        ];
      case "teamMeeting":
        return [
          { key: "form", label: "Team Meeting", Comp: TeamMeetingTemplate, pdfName: "team-meeting.pdf" },
        ];
      case "followupprescription":
        return [
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: "follow-up-prescription.pdf" },
        ];
      default:
        return [
          { key: "form", label: "Form", Comp: Template, pdfName: `${id}-form.pdf` },
          { key: "rx", label: "Prescription", Comp: PrescriptionTemplate, pdfName: `${id}-prescription.pdf` },
        ];
    }
  })();

  if (isConsultationService(id)) {
    tabs.push({
      key: "medRecommendations",
      label: "Medication Recommendations",
      Comp: MedicationRecommendationsPreviewTemplate,
      pdfName: `${id}-medication-recommendations.pdf`,
    });
  }

  return tabs;
}, [id, Template]);

  const activeTabDef = serviceTabs.find((t) => t.key === activeTab) || serviceTabs[0];

  const currentConsultation = useMemo(() => {
    switch (id) {
      case "travel": return travelConsultation;
      case "weightloss": return weightLossConsultation;
      case "weightlossFollowup": return weightLossFollowupConsultation;
      case "flu": return fluConsultation;
      case "covid": return covidConsultation;
      case "b12": return b12Consultation;
      case "earwax": return earwaxConsultation;
      case "privateprescription": return privatePrescriptionConsultation;
      case "mmr": return mmrConsultation;
      case "meningitis": return meningitisConsultation;
      case "perioddelay": return perioddelayConsultation;
      case "contraception": return contraceptionConsultation;
      case "employeeAppraisal": return employeeAppraisalConsultation;
      case "staffFileNote": return staffFileNoteConsultation;
      case "sicknessReview": return sicknessReviewConsultation;
      case "firstWrittenWarning": return firstWrittenWarningConsultation;
      case "teamMeeting": return teamMeetingConsultation;
      case "healthyLivingLog": return healthyLivingLogConsultation;
      case "travelFollowUp": return travelFollowUpOriginalData?.consultation_data || {};
      default: return {};
    }
  }, [
    id, travelConsultation, weightLossConsultation, weightLossFollowupConsultation,
    fluConsultation, covidConsultation, b12Consultation, earwaxConsultation,
    mmrConsultation, meningitisConsultation, perioddelayConsultation,
    privatePrescriptionConsultation, contraceptionConsultation, employeeAppraisalConsultation,
    staffFileNoteConsultation, sicknessReviewConsultation, firstWrittenWarningConsultation, teamMeetingConsultation, healthyLivingLogConsultation, travelFollowUpOriginalData?.consultation_data,
  ]);

  const getMergedData = useCallback(() => {
    const safePatient = { ...patient, gpName: patient.gpName || "", gpAddress: patient.gpAddress || "" };
    const mergeAll = (consult) => deepFormatDates({
      ...branch,
      pharmacyEmail: branch?.email,
      pharmacyPhone: branch?.phone || branch?.telephone,
      pharmacyAddress: branch?.pharmacyAddress || branch?.address,
      pharmacyName: branch?.pharmacyName,
      ...pharm,
      ...consult,
      ...safePatient,
      patientEmail: safePatient.email,
      patientDob: safePatient.dob,
      patientTelephone: safePatient.telephone,
      patientAddress: safePatient.address,
      email: safePatient.email || "",
      dob: safePatient.dob || "",
      telephone: safePatient.telephone || "",
      address: safePatient.address || "",
      medicationRecommendations,
    });

    switch (id) {
      case "healthyLivingLog": return mergeAll(healthyLivingLogConsultation);
      case "travel": return mergeAll(travelConsultation);
      case "weightloss": return mergeAll(weightLossConsultation);
      case "weightlossFollowup": {
        const pData = weightLossFollowupOriginalData?.patient_data || pharm.originalPatient || {};
        const rxData = weightLossFollowupOriginalData?.pharmacist_data || pharm.originalMeds || {};
        const cData = weightLossFollowupOriginalData?.consultation_data || pharm.originalConsultation || {};
        return deepFormatDates({ 
          ...pData, ...cData, ...rxData, ...pharm, 
          originalPatient: pData,
          originalMeds: rxData,
          originalConsultation: cData,
          original_consultation_id: pData.id, branch 
        });
      }

      case "flu": return mergeAll(fluConsultation);
      case "covid": return mergeAll(covidConsultation);
      case "b12": return mergeAll(b12Consultation);
      case "earwax": return mergeAll(earwaxConsultation);
      case "privateprescription": return mergeAll(privatePrescriptionConsultation);
      case "mmr": return mergeAll(mmrConsultation);
      case "meningitis": return mergeAll(meningitisConsultation);
      case "perioddelay": return mergeAll(perioddelayConsultation);
      case "contraception": return mergeAll(contraceptionConsultation);
      case "employeeAppraisal": return mergeAll(employeeAppraisalConsultation);
      case "staffFileNote": return mergeAll(staffFileNoteConsultation);
      case "sicknessReview": return mergeAll(sicknessReviewConsultation);
      case "firstWrittenWarning": return mergeAll(firstWrittenWarningConsultation);
      case "teamMeeting": return mergeAll(teamMeetingConsultation);
      case "travelFollowUp": {
        const pData = travelFollowUpOriginalData?.patient_data || pharm.originalPatient || {};
        const rxData = travelFollowUpOriginalData?.pharmacist_data || pharm.originalMeds || {};
        const cData = travelFollowUpOriginalData?.consultation_data || pharm.originalConsultation || {};
        const history = travelFollowUpOriginalData?.history || pharm.history || rxData?.history || [];
        return deepFormatDates({ 
          ...pData, ...cData, ...rxData, ...pharm, 
          history, 
          originalPatient: pData,
          originalMeds: rxData,
          originalConsultation: cData,
          original_consultation_id: pData.id, branch 
        });
      }

      default: return deepFormatDates({
        ...branch,
        pharmacyEmail: branch?.email,
        pharmacyPhone: branch?.phone || branch?.telephone,
        pharmacyAddress: branch?.pharmacyAddress || branch?.address,
        pharmacyName: branch?.pharmacyName,
        ...pharm,
        ...safePatient,
        patientEmail: safePatient.email,
        patientDob: safePatient.dob,
        patientTelephone: safePatient.telephone,
        patientAddress: safePatient.address,
        email: safePatient.email || "",
        dob: safePatient.dob || "",
        telephone: safePatient.telephone || "",
        address: safePatient.address || "",
        medicationRecommendations,
      });
    }
  }, [
    id, patient, pharm, branch, medicationRecommendations, travelConsultation, weightLossConsultation,
    fluConsultation, covidConsultation,
    b12Consultation, earwaxConsultation, mmrConsultation, meningitisConsultation,
    perioddelayConsultation, privatePrescriptionConsultation, contraceptionConsultation, employeeAppraisalConsultation,
    staffFileNoteConsultation, sicknessReviewConsultation, firstWrittenWarningConsultation, teamMeetingConsultation, healthyLivingLogConsultation, travelFollowUpOriginalData, weightLossFollowupOriginalData,
  ]);

    const tenant = useMemo(() => {
      const bId = currentUser?.branchId;
      if (bId === "wilmslow") return "WRP";
      if (bId === "southport") return "CPC";
      if (bId === "liverpool") return "247";
      
      // Fallback to name check
      const n = (currentUser?.name || "").toUpperCase();
      if (n.includes("WILMSLOW")) return "WRP";
      if (n.includes("CAREPLUS")) return "CPC";
      if (n.includes("247")) return "247";
      return "";
    }, [currentUser]);

    const performSave = useCallback(async () => {
      if (saveStatus === "saving" || saveStatus === "success") return;
      
      console.log("[PreviewPage] performSave triggered. Service:", id);
      setSaveStatus("saving");
      setSaveError("");

      // Use the memoized tenant
      if (!tenant) {
        console.warn("[PreviewPage] No tenant identified for user:", currentUser?.name);
      }

      // Robust name resolution
      const fullName = (patient.fullName || patient.name || [patient.firstName, patient.surname].filter(Boolean).join(" ") || "").trim();
      
      console.log("[PreviewPage] Resolving patient name:", { 
        fullName, 
        contextPatient: patient,
        travelFollowUpOriginalData: travelFollowUpOriginalData?.patient_data 
      });

      // 🛡️ Defensive Check: Prevent empty payloads
      if (!fullName) {
        setSaveStatus("error");
        setSaveError("Patient name is missing. Cannot save consultation.");
        console.error("[PreviewPage] Save aborted: fullName is empty.");
        return;
      }

      const row = {
        tenant,
        name: fullName,
        dob: patient.dob || "",
        address: patient.address || "",
        contactNo: patient.telephone || patient.contact_no || "",
        email: patient.email || "",
        service: id,
        date: new Date().toISOString(),
      };

      const fullPayload = {
        tenant,
        service: id,
        patient: { ...patient, fullName }, // Ensure fullName is present
        pharm: {
          ...(id === "travelFollowUp" 
            ? { 
                ...pharm, 
                history: travelFollowUpOriginalData?.history || [],
                originalPatient: travelFollowUpOriginalData?.patient_data || {},
                originalMeds: travelFollowUpOriginalData?.pharmacist_data || {},
                originalConsultation: travelFollowUpOriginalData?.consultation_data || {}
              } 
            : id === "weightlossFollowup"
              ? { 
                  ...pharm, 
                  originalPatient: weightLossFollowupOriginalData?.patient_data || {},
                  originalMeds: weightLossFollowupOriginalData?.pharmacist_data || {},
                  originalConsultation: weightLossFollowupOriginalData?.consultation_data || {}
                }
              : pharm),
          recommendations: medicationRecommendations || {},
        },

        consultation: currentConsultation || {},
        medicationRecommendations: medicationRecommendations || {},
        branch,
        extraMeta: {
          currentUserName: currentUser?.name || "",
          createdAt: new Date().toISOString(),
          branchId: currentUser?.branchId || "",
        },
        patient_name: fullName,
        dob: patient.dob || null,
        email: patient.email || "",
      };


      console.log("[PreviewPage] Starting save sequence for tenant:", tenant);
      try {
        // 1. Save Patient Row (The index used by PatientsPage)
        const rowResult = await savePatientRow(row);
        console.log("[PreviewPage] Patient row saved successfully:", rowResult);

        // 2. Save Full Submission (The detailed data)
        const submissionResult = await saveFullSubmission(fullPayload);
        console.log("[PreviewPage] Full submission saved successfully:", submissionResult);

        // 3. Verification
        if (submissionResult && (submissionResult.ok || submissionResult.id)) {
          setSaveStatus("success");
          setSavedOnce(true);
          console.log("[PreviewPage] All save operations confirmed.");
        } else {
          throw new Error("Server confirmed save but returned no confirmation ID.");
        }
      } catch (err) {
        console.error("[PreviewPage] CRITICAL SAVE FAILURE:", err);
        setSaveStatus("error");
        setSaveError(err.message || "Failed to persist consultation.");
      }
    }, [saveStatus, currentUser, patient, id, pharm, branch, currentConsultation, tenant, travelFollowUpOriginalData, weightLossFollowupOriginalData, medicationRecommendations]);


  useEffect(() => {
    if (savedOnce || saveStatus !== "idle") return;
    const timer = setTimeout(() => performSave(), 600);
    return () => clearTimeout(timer);
  }, [savedOnce, saveStatus, performSave]);

  // 🛡️ Navigation Protection: Warn user if leaving during save
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (saveStatus === "saving") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [saveStatus]);

  const waitForImages = async (container) => {
    const imgs = container.querySelectorAll("img");
    const tasks = Array.from(imgs).filter(img => !img.complete).map(img => 
      new Promise(res => {
        img.addEventListener("load", res, { once: true });
        img.addEventListener("error", res, { once: true });
      })
    );
    if (tasks.length) await Promise.all(tasks);
  };

  const generatePDF = useCallback(async (Comp, fileName, extraProps = {}) => {
    const isACWY = fileName.includes("acwy-certificate");
    const isLandscape = id === "healthyLivingLog" || fileName.includes("healthy-living");
    const host = document.createElement("div");
    Object.assign(host.style, {
      position: "absolute", left: "-99999px", top: "0",
      width: isLandscape ? "1080px" : isACWY ? "680px" : "900px",
      background: "#fff", padding: isACWY ? "0" : isLandscape ? "0px" : "24px", zIndex: "-1",
    });
    document.body.appendChild(host);

    const root = createRoot(host);
    const mergedData = getMergedData();
    const { patientF, pharmF, consultF } = formatSlices(patient, pharm, currentConsultation, branch);

    root.render(
      <AppContext.Provider value={{
        patient, pharm, currentUser, branch, travelConsultation, weightLossConsultation,
        fluConsultation, covidConsultation, b12Consultation, earwaxConsultation, mmrConsultation,
        meningitisConsultation, perioddelayConsultation, privatePrescriptionConsultation,
        contraceptionConsultation, employeeAppraisalConsultation, staffFileNoteConsultation, sicknessReviewConsultation, firstWrittenWarningConsultation, teamMeetingConsultation, healthyLivingLogConsultation, weightLossFollowupConsultation, travelFollowUpOriginalData, weightLossFollowupOriginalData,
        medicationRecommendations,
      }}>
        <Comp
          data={mergedData} consultation={consultF} pharmacist={pharmF}
          patientForm={patientF} pharmacistForm={pharmF} consultationData={consultF}
          serviceId={id} serviceName={id.toUpperCase()} isPDF={isACWY} {...extraProps}
        />
      </AppContext.Provider>
    );

    await new Promise(r => requestAnimationFrame(r));
    await new Promise(r => setTimeout(r, 200));
    await waitForImages(host);

    try {
      const canvas = await html2canvas(host, {
        scale: isLandscape ? 2 : isACWY ? 2.5 : 1.25,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const imgData = canvas.toDataURL("image/jpeg", isLandscape || isACWY ? 1.0 : 0.85);
      const pdf = new jsPDF({ orientation: isLandscape ? "l" : "p", unit: "pt", format: "a4", compress: true });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      if (isLandscape) {
        const margin = 28.3; // 10mm margin
        const printWidth = pdfWidth - margin * 2;
        const ratio = printWidth / canvas.width;
        const printHeight = canvas.height * ratio;

        pdf.addImage(imgData, "JPEG", margin, margin, printWidth, printHeight);
      } else {
        const ratio = pdfWidth / canvas.width;
        const scaledHeight = canvas.height * ratio;

        let heightLeft = scaledHeight;
        let position = 0;

        pdf.addImage(imgData, "JPEG", 0, position, pdfWidth, scaledHeight);
        heightLeft -= pdfHeight;

        while (heightLeft > 0) {
          position -= pdfHeight;
          pdf.addPage();
          pdf.addImage(imgData, "JPEG", 0, position, pdfWidth, scaledHeight);
          heightLeft -= pdfHeight;
        }
      }
      const pName = patient.fullName || [patient.firstName, patient.surname].filter(Boolean).join(" ");
      const safeName = pName ? pName.replace(/\s+/g, "_") : "form";
      pdf.save(`${safeName}-${fileName}`);
    } finally {
      try { root.unmount(); } catch { }
      document.body.removeChild(host);
    }
  }, [getMergedData, patient, pharm, branch, currentUser, currentConsultation, id, medicationRecommendations, travelConsultation, weightLossConsultation, fluConsultation, covidConsultation, b12Consultation, earwaxConsultation, mmrConsultation, meningitisConsultation, perioddelayConsultation, privatePrescriptionConsultation, contraceptionConsultation, employeeAppraisalConsultation, staffFileNoteConsultation, sicknessReviewConsultation, firstWrittenWarningConsultation, teamMeetingConsultation, healthyLivingLogConsultation, weightLossFollowupConsultation, travelFollowUpOriginalData, weightLossFollowupOriginalData]);

  const downloadPDFs = useCallback(async () => {
    for (const tab of serviceTabs) {
      await generatePDF(tab.Comp, tab.pdfName, { serviceId: id });
    }
  }, [serviceTabs, generatePDF, id]);

  useEffect(() => {
    const params = parseQueryFromLocation(location);
    if (isAutoDownloadOn(params) && !autoDownloaded) {
      const timer = setTimeout(async () => {
        try { await downloadPDFs(); } catch (err) { console.error("Auto PDF failed:", err); }
        finally { setAutoDownloaded(true); }
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [location, autoDownloaded, downloadPDFs]);

  const formatted = useMemo(() => formatSlices(patient, pharm, currentConsultation, branch), [patient, pharm, currentConsultation, branch]);

  return (
    <div className="preview-page">
      <div className="preview-header">
        <h2>Consultation Preview</h2>
        
        <div className={`save-badge save-badge--${saveStatus}`}>
          {saveStatus === "saving" && "⏳ Saving consultation..."}
          {saveStatus === "success" && "✅ Consultation saved to database"}
          {saveStatus === "error" && (
            <div className="save-error-content">
              <span>❌ Save Failed: {saveError}</span>
              <button className="btn btn--small" onClick={performSave}>Retry Save</button>
            </div>
          )}
        </div>
      </div>

      <div className="tabs">
        {serviceTabs.map((t) => (
          <button key={t.key} className={`tab ${activeTab === t.key ? "tab--active" : ""}`} onClick={() => setActiveTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <div ref={previewRef} className="preview-container">
        {activeTabDef && (
          <activeTabDef.Comp
            data={getMergedData()}
            consultation={formatted.consultF}
            pharmacist={formatted.pharmF}
            patientForm={formatted.patientF}
            pharmacistForm={formatted.pharmF}
            consultationData={formatted.consultF}
            serviceId={id}
            serviceName={id.toUpperCase()}
          />
        )}
      </div>

      <div className="preview-actions">
        {isConsultationService(id) && (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => navigate(`/service/${id}/recommendations`)}
            style={{ marginRight: "1rem" }}
          >
            ← Back to Recommendations
          </button>
        )}

        <button 
          className="btn btn--primary" 
          onClick={downloadPDFs}
          disabled={saveStatus === "saving"}
        >
          {saveStatus === "saving" ? "Please wait..." : "Download as PDF"}
        </button>

        {saveStatus === "error" && (
          <p className="error-text">Please ensure the consultation is saved before leaving this page.</p>
        )}
      </div>
    </div>
  );
}
