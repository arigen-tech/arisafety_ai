import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AppAlert } from "../appAlert";
import { MdRemoveRedEye } from "react-icons/md";
import { TitleBar } from "../components/UI/TitleBar";
import { getRequest } from "../service/apiService";
import { useTranslatedApiValues } from "../hooks/useTranslatedApiValues";
import { ENDPOINTS } from "../config/apiConfig";

// Converts one backend record into the shape the table uses.
const mapObservation = (item, isFieldOfficerView) => {
  const created = item.created_at || item.reported_at || item.date || item.created_date;
  const d = created ? new Date(created) : null;
  const validDate = d && !isNaN(d);

  return {
    id: item.observation_id ?? item.code ?? item.id,
    dbId: item.id,
    location: item.plant ?? item.plant_name ?? item.location ?? "-",
    priority: String(item.risk ?? item.risk_level ?? item.priority ?? "-").toUpperCase(),
    reportedBy: item.reported_by ?? item.reported_by_name ?? item.created_by ?? "-",
    date: validDate ? d.toLocaleDateString("en-GB") : "-",
    time: validDate
      ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase()
      : "",
    status: getObservationStatus(item, isFieldOfficerView),
    departmentId: item.department_id ?? item.departmentId ?? item.department?.id ?? "",
    plantId: item.plant_id ?? item.plantId ?? item.plant?.id ?? "",
    observation: item,
  };
};

const getObservationStatus = (item, isFieldOfficerView) => {
  const submission = item.field_officer_submission ?? item.fieldOfficerSubmission;
  const rawStatus = item.workflow_status ?? item.status ?? "";
  const normalizedStatus = String(rawStatus).trim().toUpperCase().replace(/[\s-]+/g, "_");

  if (
    ["FIELD_OFFICER_SUBMITTED", "SUBMITTED_BY_OFFICER", "SUBMITTED_BY_FIELD_OFFICER"].includes(normalizedStatus) ||
    submission?.submitted_at ||
    submission?.submittedAt ||
    submission?.submitted === true ||
    String(submission?.status ?? "").trim().toUpperCase() === "SUBMITTED"
  ) {
    return isFieldOfficerView ? "Submitted" : "Field Officer Submitted";
  }

  if (isFieldOfficerView) return "Pending";

  const capa = item.capa_recommendation ?? item.capaRecommendation;
  const fieldOfficer = item.field_officer ?? item.fieldOfficer ?? item.assigned_field_officer ?? item.assignedFieldOfficer;
  const assignedOfficer = [
    item.field_officer_id,
    item.fieldOfficerId,
    item.assigned_field_officer_id,
    item.assignedFieldOfficerId,
    item.responsible_person_id,
    item.responsiblePersonId,
    capa?.field_officer_id,
    capa?.fieldOfficerId,
    capa?.responsible_person_id,
    capa?.responsiblePersonId,
    fieldOfficer?.user_id,
    fieldOfficer?.userId,
    fieldOfficer?.id,
  ].some((value) => value !== undefined && value !== null && value !== "" && value !== 0);

  if (assignedOfficer) return "Field Officer Assigned";

  return "Pending";
};

const formatStatus = (status) => String(status ?? "Pending").replace(/_/g, " ");
const normalizeRoleName = (roleName) =>
  String(roleName ?? "").replace(/[\s_-]/g, "").toLowerCase();
const getPendingDisplayValues = (row) => [
  String(row.location),
  String(row.priority),
  String(row.reportedBy),
  formatStatus(row.status),
];

export const Pending = () => {
  const navigate = useNavigate();
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}") || {};
    } catch (error) {
      console.error("Stored user data could not be read:", error);
      return {};
    }
  })();
  const activeRoleName = localStorage.getItem("selectedRoleName")
    || user.role_name
    || (typeof user.role === "string" ? user.role : "");
  const activeRoleId = localStorage.getItem("selectedRoleId")
    || String(user.role_id ?? "");
  const isFieldOfficerView = normalizeRoleName(activeRoleName) === "fieldofficer";
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const { translatedRows, translationError } = useTranslatedApiValues(rows, getPendingDisplayValues);

  useEffect(() => {
    let ignore = false;

    const loadPending = async () => {
      try {
        let showFieldOfficerStatuses = isFieldOfficerView;
        if (!String(activeRoleName).trim() && activeRoleId) {
          try {
            const roleResponse = await getRequest(ENDPOINTS.CATALOG_ROLE);
            const roleRecords = Array.isArray(roleResponse)
              ? roleResponse
              : roleResponse?.data || roleResponse?.items || roleResponse?.rows || [];
            const roleList = Array.isArray(roleRecords) ? roleRecords : [];
            const activeRole = roleList.find((role) =>
              String(role.role_id ?? role.roleId) === activeRoleId
            );
            showFieldOfficerStatuses =
              normalizeRoleName(activeRole?.role_name ?? activeRole?.roleName) === "fieldofficer";
          } catch (error) {
            console.error("Active role could not be resolved:", error);
          }
        }

        const res = await getRequest(ENDPOINTS.PENDING_OBSERVATIONS);

        // Works for [..] or { items | data | results: [..] }
        const list = Array.isArray(res)
          ? res
          : res?.items || res?.data || res?.results || [];

        if (!ignore) setRows(list.map((item) => mapObservation(item, showFieldOfficerStatuses)));
      } catch (err) {
        if (ignore) return;
        console.error("Pending observations could not be loaded:", err);

        // Token missing or expired
        if (err.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/login");
          return;
        }

        AppAlert.fire({
          icon: "error",
          title: "Could not load observations",
          text: err.status === undefined
            ? "Unable to connect to the server. Please try again."
            : "Unable to load observations. Please try again.",
        });
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadPending();
    return () => { ignore = true; };
  }, [navigate, activeRoleId, activeRoleName, isFieldOfficerView]);

  return (
    <>
      <TitleBar title="Pending Observation" />
      {translationError && <p role="alert">{translationError}</p>}

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Observation ID</th>
                <th>Plant</th>
                <th>Risk</th>
                <th>Reported By</th>
                <th>Reported Date & Time</th>
                <th>Status</th>
                <th className="text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="text-center">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan="7" className="text-center">No pending observations</td></tr>
              ) : (
                rows.map(({ id, dbId, location, priority, reportedBy, date, time, status, departmentId, plantId, observation }, index) => {
                  const [translatedLocation, translatedPriority, translatedReporter, translatedStatus] =
                    translatedRows[index] || getPendingDisplayValues({ location, priority, reportedBy, status });
                  return (
                  <tr key={dbId ?? id}>
                    <td data-translation-api="true">{id}</td>
                    <td data-translation-api="true">{translatedLocation}</td>
                    <td data-translation-api="true">{translatedPriority}</td>
                    <td data-translation-api="true">{translatedReporter}</td>
                    <td data-translation-api="true">{date} - {time}</td>
                    <td data-translation-api="true">{translatedStatus}</td>
                    <td>
                      <div className="items-center">
                        <Link
                          to={`/observation-details?id=${dbId ?? id}&department_id=${departmentId}&plant_id=${plantId}`}
                          className="btn- btn-view"
                          title="View"
                          state={{ observation }}
                        >
                          <MdRemoveRedEye />
                        </Link>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};