import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { TitleBar } from "../components/UI/TitleBar"
import { getRequest } from "../service/apiService"
import { ENDPOINTS } from "../config/apiConfig"
import { getObservationEvidenceBlob } from "../service/observationEvidence"

const toArray = (response, keys = []) => {
    if (Array.isArray(response)) return response
    const data = response?.data ?? response
    if (Array.isArray(data)) return data
    for (const key of [...keys, "items", "rows", "results"]) {
        if (Array.isArray(data?.[key])) return data[key]
    }
    return []
}

const pick = (object, keys, fallback = "") => {
    for (const key of keys) {
        if (object?.[key] !== undefined && object[key] !== null) return object[key]
    }
    return fallback
}

const getTodayDate = () => {
    const date = new Date()
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
    return date.toISOString().slice(0, 10)
}

const getFileName = (attachment) => {
    const name = pick(attachment, ["file_name", "fileName", "filename", "name"])
    if (name) return String(name)
    const filePath = pick(attachment, ["file_path", "filePath", "file_url", "fileUrl"])
    return String(filePath || "").split(/[?#]/)[0].split(/[\\/]/).pop() || "Evidence"
}

const isVideoAttachment = (attachment) => {
    const fileType = String(pick(attachment, ["file_type", "fileType", "mime_type", "mimeType"])).toUpperCase()
    return fileType === "VIDEO" || fileType.startsWith("VIDEO/")
}

export const AssignedObservationDetails = () => {
    const navigate = useNavigate();
    const location = useLocation()
    const observation = location.state?.observation
    const observationId = pick(observation, ["observation_id", "observationId", "id"])
    const plantId = String(pick(observation, ["plant_id", "plantId"], pick(observation?.plant, ["id"], "")) || "1")
    const initialDepartmentId = String(pick(observation, ["department_id", "departmentId"], "") || "1")
    const [departments, setDepartments] = useState([])
    const [departmentId, setDepartmentId] = useState(initialDepartmentId)
    const [targetDate, setTargetDate] = useState(getTodayDate)
    const [responsiblePeople, setResponsiblePeople] = useState([])
    const [departmentsLoading, setDepartmentsLoading] = useState(true)
    const [peopleLoading, setPeopleLoading] = useState(false)
    const [departmentError, setDepartmentError] = useState("")
    const [peopleError, setPeopleError] = useState("")
    const [observationDetails, setObservationDetails] = useState(observation ?? null)
    const [evidenceLoading, setEvidenceLoading] = useState(Boolean(observationId))
    const [evidenceError, setEvidenceError] = useState("")
    const [preview, setPreview] = useState(null)
    const [previewingAttachmentId, setPreviewingAttachmentId] = useState("")

    useEffect(() => {
        let ignore = false

        const loadObservationDetails = async () => {
            if (!observationId) {
                setEvidenceError("Observation ID is missing.")
                setEvidenceLoading(false)
                return
            }

            setEvidenceLoading(true)
            setEvidenceError("")
            try {
                const response = await getRequest(ENDPOINTS.OBSERVATION(observationId))
                if (!ignore) {
                    setObservationDetails(response?.data?.observation ?? response?.observation ?? response?.data ?? response)
                }
            } catch (error) {
                console.error("Observation evidence metadata could not be loaded:", error)
                if (!ignore) {
                    setEvidenceError(error.message || "Observation evidence could not be loaded.")
                }
            } finally {
                if (!ignore) setEvidenceLoading(false)
            }
        }

        loadObservationDetails()
        return () => { ignore = true }
    }, [observationId])

    useEffect(() => {
        let ignore = false

        const loadDepartments = async () => {
            try {
                const response = await getRequest(ENDPOINTS.CATALOG_DEPARTMENT)
                if (!ignore) setDepartments(toArray(response, ["departments"]))
            } catch (error) {
                if (!ignore) {
                    console.error("Department load failed:", error)
                    setDepartmentError(error.message || "Departments could not be loaded")
                }
            } finally {
                if (!ignore) setDepartmentsLoading(false)
            }
        }

        loadDepartments()
        return () => { ignore = true }
    }, [])

    useEffect(() => {
        let ignore = false
        const endpoint = ENDPOINTS.CATALOG_RESPONSIBLE_PEOPLE(departmentId, plantId)

        const loadResponsiblePeople = async () => {
            setPeopleLoading(true)
            setPeopleError("")
            try {
                const response = await getRequest(endpoint)
                if (!ignore) {
                    setResponsiblePeople(toArray(response, [
                        "responsible_people",
                        "responsiblePeople",
                        "people",
                        "users",
                    ]))
                }
            } catch (error) {
                if (!ignore) {
                    console.error("Responsible people load failed:", error)
                    setResponsiblePeople([])
                    setPeopleError(error.message || "Responsible people could not be loaded")
                }
            } finally {
                if (!ignore) setPeopleLoading(false)
            }
        }

        loadResponsiblePeople()
        return () => { ignore = true }
    }, [departmentId, plantId])

    useEffect(() => () => {
        if (preview?.url) URL.revokeObjectURL(preview.url)
    }, [preview])

    const attachments = Array.isArray(observationDetails?.attachments)
        ? observationDetails.attachments
        : []
    const openEvidence = async (attachment) => {
        const attachmentId = pick(attachment, ["attachment_id", "attachmentId", "id"])
        setPreviewingAttachmentId(String(attachmentId))
        setEvidenceError("")
        try {
            const blob = await getObservationEvidenceBlob(observationId, attachment)
            setPreview({
                url: URL.createObjectURL(blob),
                name: getFileName(attachment),
                type: isVideoAttachment(attachment) ? "VIDEO" : "IMAGE",
            })
        } catch (error) {
            console.error("Observation evidence could not be opened:", error)
            setEvidenceError(error.message || "The evidence image could not be opened.")
        } finally {
            setPreviewingAttachmentId("")
        }
    }

    return (
        <>

            <div className='title-bar'>
                <button type='button' className="btnBack" onClick={() => navigate(-1)}></button>
                <TitleBar title="Assigned Observation Details" />
            </div>

            <div class="card mb-20">
                <div class="grid mb-10">
                    <div class="form-group">
                        <label>Observation ID</label>
                        <input placeholder="" disabled="" readonly="" type="text" value="26" />
                    </div>
                    <div class="form-group">
                        <label>Observation Type</label>
                        <input placeholder="" disabled="" readonly="" type="text" value="Unsafe Act" />
                    </div><div class="form-group">
                        <label>Business Unit</label>
                        <input placeholder="" disabled="" readonly="" type="text" value="Air International" />
                    </div>
                    <div class="form-group">
                        <label>Plant </label>
                        <input placeholder="" disabled="" readonly="" type="text" value="Bengaluru" />
                    </div><div class="form-group">
                        <label>Department </label>
                        <input placeholder="" disabled="" readonly="" type="text" value="-" />
                    </div>
                    <div class="form-group">
                        <label>Location</label>
                        <input placeholder="" disabled="" readonly="" type="text" value="Karnataka" />
                    </div>
                    <div class="form-group">
                        <label>Observation Date &amp; Time</label>
                        <input placeholder="" disabled="" readonly="" type="text" value="16-Oct-2026 - 4:37pm" />
                    </div>
                    <div class="form-group">
                        <label>Reported By</label>
                        <input placeholder="" disabled="" readonly="" type="text" value="Employee #2" />
                    </div>
                    <div class="form-group">
                        <label>Description </label>
                        <textarea disabled="" readonly="">xyz</textarea>
                    </div>
                </div>
            </div>

            <div class="card mb-20">
                <div class="titleInner">
                    <h3>Evidence</h3>
                    <p>View supporting documents, images and videos related to this record.</p>
                </div>
                <div class="table-wrapper mb-10">
                    <table>
                        <thead>
                            <tr>
                                <th>Evidence Type</th>
                                <th>File Name</th>
                                <th class="text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {evidenceLoading ? (
                                <tr><td colSpan={3} className="text-center">Loading evidence...</td></tr>
                            ) : attachments.length === 0 ? (
                                <tr><td colSpan={3} className="text-center">No evidence uploaded</td></tr>
                            ) : attachments.map((attachment, index) => {
                                const evidenceType = String(attachment.evidence_type || "").toUpperCase()
                                const attachmentId = pick(attachment, ["attachment_id", "attachmentId", "id"], index)
                                const isVideo = isVideoAttachment(attachment)
                                return (
                                    <tr key={attachmentId}>
                                        <td>{evidenceType === "PRE" ? "Before Correction" : evidenceType === "POST" ? "After Correction" : "Evidence"}</td>
                                        <td>{getFileName(attachment)}</td>
                                        <td className="text-center">
                                            <button
                                                type="button"
                                                className="btnView"
                                                disabled={Boolean(previewingAttachmentId)}
                                                onClick={() => openEvidence(attachment)}
                                            >
                                                {previewingAttachmentId === String(attachmentId)
                                                    ? "Loading..."
                                                    : isVideo ? "Play" : "View"}
                                            </button>
                                        </td>
                                    </tr>
                                )
                            })}
                            {evidenceError && (
                                <tr><td colSpan={3} role="alert">{evidenceError}</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="card mb-20">
                <h3 class="mb-10">AI Analysis</h3>
                <div class="grid mb-20">
                    <div class="form-group">
                        <label>AI Finding </label>
                        <textarea disabled="" readonly="">PPE compliance</textarea>
                    </div>
                    <div class="form-group">
                        <label>AI Classification </label>
                        <textarea disabled="" readonly="">Unsafe Act</textarea>
                    </div>
                    <div class="form-group">
                        <label>Detected Condition </label>
                        <textarea disabled="" readonly="">Image detections: Helmet, Person, neutral</textarea>
                    </div>
                    <div class="form-group">
                        <label>Risk Indication </label>
                        <input placeholder="" disabled="" readonly="" type="text" value="MEDIUM" />
                    </div>
                    <div class="form-group">
                        <label>Confidence </label>
                        <input placeholder="" disabled="" readonly="" type="text" value="Image and text analysis" />
                    </div>
                    <div class="form-group">
                        <label>AI Observation Summary</label>
                        <textarea disabled="" readonly="">Automated analysis is unavailable; review the observation manually.</textarea>
                    </div>
                </div>
                <h4 class="mb-10">PPE Analysis</h4>
                <div class="table-wrapper mb-10">
                    <table>
                        <thead>
                            <tr>
                                <th><b>PPE Item</b></th>
                                <th class="text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><b>Helmet</b></td>
                                <td class="text-center"><span class="approved">✓&nbsp; Detected</span></td>
                            </tr>
                            <tr>
                                <td><b>Safety Glasses</b></td>
                                <td class="text-center"><span class="rejected">✕&nbsp; Missing</span></td>
                            </tr>
                            <tr>
                                <td><b>Safety Footwear</b></td>
                                <td class="text-center"><span class="rejected">✕&nbsp; Missing</span></td>
                            </tr>
                            <tr>
                                <td><b>Gloves</b></td>
                                <td class="text-center"><span class="rejected">✕&nbsp; Missing</span></td>
                            </tr>
                            <tr>
                                <td><b>Safety Vest</b></td>
                                <td class="text-center"><span class="rejected">✕&nbsp; Missing</span></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="card mb-20">
                <h3 class="mb-10">AI Recommendation</h3>
                <div class="grid mb-15">
                    <div class="form-group">
                        <label>Recommended Action </label>
                        <textarea disabled="" readonly="">Provide and verify vest PPE before work continues.
                            Provide and verify.</textarea>
                    </div>
                    <div class="form-group">
                        <label>Risk Priority </label>
                        <input placeholder="" disabled="" readonly="" type="text" value="MEDIUM" />
                    </div>
                    <div class="form-group">
                        <label>Recommended Action Type</label>
                        <input placeholder="" disabled="" readonly="" type="text" value="Corrective Action" />
                    </div>
                    <div class="form-group">
                        <label>AI Recommendation </label>
                        <textarea disabled="" readonly="">Required personal protective equipment may be missing.</textarea>
                    </div>
                </div>
            </div>

            <div class="card mb-20">
                <h3 class="mb-10">CAPA Action</h3>
                <div class="grid mb-15">
                    <div class="form-group">
                        <label>Corrective Action</label>
                        <textarea name="correctiveAction"></textarea>
                    </div>
                    <div class="form-group">
                        <label>Preventive Action</label>
                        <textarea name="preventiveAction"></textarea>
                    </div>
                    <div class="form-group">
                        <label>Responsible Person </label>
                        <select name="responsiblePerson" disabled={!departmentId || peopleLoading || Boolean(peopleError)}>
                            <option value="">
                                {!departmentId ? "Select department first" : peopleLoading ? "Loading..." : peopleError ? "Could not load responsible people" : "Select"}
                            </option>
                            {responsiblePeople.map((person, index) => {
                                const personId = pick(person, ["user_id", "userId", "employee_id", "id", "value"], index)
                                const personName = pick(person, ["name", "full_name", "fullName", "user_name", "username", "employee_name"], "")
                                if (!personName) return null
                                return <option key={personId} value={personId}>{personName}</option>
                            })}
                        </select>
                        {peopleError && <small role="alert">{peopleError}</small>}
                    </div>
                    <div class="form-group">
                        <label>Department </label>
                        <select
                            value={departmentId}
                            onChange={(event) => {
                                setDepartmentId(event.target.value)
                                setResponsiblePeople([])
                                setPeopleError("")
                            }}
                            disabled={departmentsLoading || Boolean(departmentError)}
                        >
                            <option value="">{departmentsLoading ? "Loading..." : departmentError ? "Could not load departments" : "Select"}</option>
                            {departments.map((department, index) => {
                                const id = pick(department, ["id", "department_id", "departmentId"], index)
                                const name = pick(department, ["name", "department_name", "departmentName", "dept_name"])
                                return <option key={id} value={id}>{name || `Department ${id}`}</option>
                            })}
                        </select>
                        {departmentError && <small role="alert">{departmentError}</small>}
                    </div>
                    <div class="form-group">
                        <label>Target Date</label>
                        <input
                            type="date"
                            value={targetDate}
                            name="targetDate"
                            onChange={(event) => setTargetDate(event.target.value)}
                        />
                    </div>
                    <div class="form-group">
                        <label>Priority</label>
                        <select name="priority">
                            <option value="">Select</option>
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Photos</label>
                        <input accept="image/*" multiple="" type="file" />
                    </div>
                    <div class="btn-group itemEnd">
                        <button type="button" class="btn btn-primary">CAPA Recommendation</button>
                    </div>
                </div>
            </div>

            <div class="d-flex">
                <button type="button" class="btn btn-gray" onClick={() => navigate(-1)}>Back</button>
                <Link
                    to={`/assigned-observation-submission?id=${encodeURIComponent(observationId)}`}
                    state={{ observation }}
                    className="btn btn-primary"
                >
                    Submit
                </Link>
            </div>

            {preview && (
                <div className="modalBackdrop">
                    <div className="popupModal" role="dialog" aria-modal="true" aria-labelledby="evidence-preview-title">
                        <div className="modalHeader">
                            <h2 id="evidence-preview-title">{preview.name}</h2>
                            <button type="button" title="Close" onClick={() => setPreview(null)}>Close</button>
                        </div>
                        <div className="modalBody">
                            {preview.type === "VIDEO" ? (
                                <video
                                    src={preview.url}
                                    controls
                                    autoPlay
                                    style={{ display: "block", maxWidth: "100%", maxHeight: "70vh" }}
                                />
                            ) : (
                                <img
                                    src={preview.url}
                                    alt={preview.name}
                                    style={{ display: "block", maxWidth: "100%", maxHeight: "70vh", objectFit: "contain" }}
                                />
                            )}
                        </div>
                    </div>
                </div>
            )}

        </>
    )
}
