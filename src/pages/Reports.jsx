import { useEffect, useState } from "react"
import { TitleBar } from "../components/UI/TitleBar"
import { ENDPOINTS, getApiUrl } from "../config/apiConfig"
import { getRequest } from "../service/apiService"
import { getObservationEvidenceBlob } from "../service/observationEvidence"

const toArray = (response) => {
    if (Array.isArray(response)) return response
    const data = response?.data ?? response
    if (Array.isArray(data)) return data
    const rows = data?.items ?? data?.rows ?? data?.results ?? data?.observations
    return Array.isArray(rows) ? rows : []
}

const pick = (item, keys, fallback = "") => {
    for (const key of keys) {
        if (item?.[key] !== undefined && item[key] !== null) return item[key]
    }
    return fallback
}

const mapCatalogOptions = (response, idKeys, nameKeys) =>
    toArray(response)
        .map((item, index) => ({
            id: String(pick(item, idKeys, index)),
            name: String(pick(item, nameKeys, "")),
        }))
        .filter((option) => option.name.trim())

const formatDateForQuery = (date) => {
    const [year, month, day] = date.split("-")
    return `${day}-${month}-${year}`
}

const formatDateTime = (value) => {
    if (!value) return "-"
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

const getApiErrorMessage = (body, fallback) => {
    const detail = body && typeof body === "object"
        ? body.detail ?? body.message
        : body
    if (Array.isArray(detail)) {
        return detail.map((item) => item.msg).filter(Boolean).join("; ") || fallback
    }
    return typeof detail === "string" && detail ? detail : fallback
}

const CatalogSelect = ({
    id,
    label,
    options,
    loading,
    error,
    value,
    onChange,
}) => {
    return (
        <div className="form-group">
            <label htmlFor={id}>{label}</label>
            <select
                id={id}
                value={value}
                disabled={loading || Boolean(error)}
                onChange={(event) => onChange(event.target.value)}
                aria-describedby={error ? `${id}-error` : undefined}
            >
                <option value="">
                    {loading ? "Loading..." : error ? "Could not load options" : "Select"}
                </option>
                {options.map((option) => (
                    <option key={option.id} value={option.id}>{option.name}</option>
                ))}
            </select>
            {error && <small id={`${id}-error`} role="alert">{error}</small>}
        </div>
    )
}

export const Reports = () => {
    const [filters, setFilters] = useState({
        fromDate: "",
        toDate: "",
        businessUnitId: "",
        plantId: "",
        departmentId: "",
    })
    const [results, setResults] = useState([])
    const [hasSearched, setHasSearched] = useState(false)
    const [catalogs, setCatalogs] = useState({
        businessUnits: [],
        plants: [],
        departments: [],
    })
    const [loading, setLoading] = useState({
        businessUnits: true,
        plants: true,
        departments: true,
        searching: false,
    })
    const [errors, setErrors] = useState({
        businessUnits: "",
        plants: "",
        departments: "",
    })
    const [reportFeedback, setReportFeedback] = useState({ message: "", isError: false })
    const [downloadingObservationId, setDownloadingObservationId] = useState("")
    const [loadingEvidenceObservationId, setLoadingEvidenceObservationId] = useState("")
    const [evidencePreview, setEvidencePreview] = useState(null)

    useEffect(() => {
        let ignore = false
        const catalogRequests = [
            {
                key: "businessUnits",
                endpoint: ENDPOINTS.CATALOG_BUSINESS_UNIT,
                idKeys: ["id", "business_unit_id", "businessUnitId", "value"],
                nameKeys: ["name", "business_unit_name", "businessUnitName", "label", "title"],
                errorLabel: "Business units",
            },
            {
                key: "plants",
                endpoint: ENDPOINTS.CATALOG_PLANT,
                idKeys: ["id", "plant_id", "plantId", "value"],
                nameKeys: ["name", "plant_name", "plantName", "label", "title"],
                errorLabel: "Plants",
            },
            {
                key: "departments",
                endpoint: ENDPOINTS.CATALOG_DEPARTMENT,
                idKeys: ["id", "department_id", "departmentId", "value"],
                nameKeys: ["name", "department_name", "departmentName", "dept_name", "label", "title"],
                errorLabel: "Departments",
            },
        ]

        Promise.allSettled(catalogRequests.map(({ endpoint }) => getRequest(endpoint)))
            .then((results) => {
                if (ignore) return
                results.forEach((result, index) => {
                    const catalog = catalogRequests[index]
                    setLoading((current) => ({ ...current, [catalog.key]: false }))
                    if (result.status === "fulfilled") {
                        setCatalogs((current) => ({
                            ...current,
                            [catalog.key]: mapCatalogOptions(result.value, catalog.idKeys, catalog.nameKeys),
                        }))
                    } else {
                        console.error(`${catalog.errorLabel} lookup failed:`, result.reason)
                        setErrors((current) => ({
                            ...current,
                            [catalog.key]: result.reason?.message || `${catalog.errorLabel} could not be loaded.`,
                        }))
                    }
                })
            })

        return () => { ignore = true }
    }, [])

    useEffect(() => () => {
        if (!evidencePreview) return
        const images = evidencePreview.before
            .concat(evidencePreview.after, evidencePreview.other)
        images.forEach(({ url }) => URL.revokeObjectURL(url))
    }, [evidencePreview])

    const updateFilter = (key, value) => {
        setFilters((current) => ({ ...current, [key]: value }))
        setResults([])
        setHasSearched(false)
        setReportFeedback({ message: "", isError: false })
    }

    const handleSearch = async (event) => {
        event.preventDefault()
        if (!filters.fromDate || !filters.toDate) {
            setReportFeedback({
                message: "Select both dates before searching.",
                isError: true,
            })
            return
        }
        if (filters.fromDate > filters.toDate) {
            setReportFeedback({
                message: "From date must be on or before the to date.",
                isError: true,
            })
            return
        }

        const query = new URLSearchParams({
            from_date: formatDateForQuery(filters.fromDate),
            to_date: formatDateForQuery(filters.toDate),
        })
        if (filters.businessUnitId) query.set("business_unit_id", filters.businessUnitId)
        if (filters.plantId) query.set("plant_id", filters.plantId)
        if (filters.departmentId) query.set("department_id", filters.departmentId)

        setLoading((current) => ({ ...current, searching: true }))
        setResults([])
        setHasSearched(false)
        setReportFeedback({ message: "", isError: false })
        try {
            const response = await getRequest(`${ENDPOINTS.OBSERVATION_SEARCH}?${query.toString()}`)
            setResults(toArray(response))
            setHasSearched(true)
        } catch (error) {
            console.error("Observation search failed:", error)
            const message = error.status === 401
                ? "Your session has expired. Sign in again to search observations."
                : error.status === 403
                    ? "You are not authorized to search observations."
                    : error.message || "Could not search observations. Please try again."
            setReportFeedback({ message, isError: true })
        } finally {
            setLoading((current) => ({ ...current, searching: false }))
        }
    }

    const handleViewEvidence = async (observation) => {
        const observationId = pick(observation, ["observation_id", "observationId", "id"])
        if (!observationId) {
            setReportFeedback({ message: "This result has no observation ID.", isError: true })
            return
        }

        setLoadingEvidenceObservationId(String(observationId))
        setReportFeedback({ message: "", isError: false })
        const previewImages = { before: [], after: [], other: [] }
        try {
            const attachments = Array.isArray(observation.attachments) ? observation.attachments : []

            for (const attachment of attachments) {
                const blob = await getObservationEvidenceBlob(observationId, attachment)
                const evidenceType = String(attachment.evidence_type || "").toUpperCase()
                const section = evidenceType === "PRE"
                    ? "before"
                    : evidenceType === "POST"
                        ? "after"
                        : "other"
                const fileUrl = String(attachment.file_url || "")
                const name = String(pick(attachment, ["file_name", "filename", "name"]))
                    || fileUrl.split(/[?#]/)[0].split(/[\\/]/).pop()
                    || `Observation ${observationId} image`
                previewImages[section].push({
                    url: URL.createObjectURL(blob),
                    name,
                    label: evidenceType === "PRE"
                        ? "Before"
                        : evidenceType === "POST"
                            ? "After"
                            : "Evidence",
                })
            }

            setEvidencePreview({ observationId, ...previewImages })
        } catch (error) {
            Object.values(previewImages).flat().forEach(({ url }) => URL.revokeObjectURL(url))
            console.error("Observation evidence could not be loaded:", error)
            setReportFeedback({
                message: error.message || "Could not load before/after images.",
                isError: true,
            })
        } finally {
            setLoadingEvidenceObservationId("")
        }
    }

    const handleDownloadReport = async (observation) => {
        const observationId = pick(observation, ["observation_id", "observationId", "id"])
        if (!observationId) {
            setReportFeedback({ message: "This result has no observation ID.", isError: true })
            return
        }

        setDownloadingObservationId(String(observationId))
        setReportFeedback({ message: "", isError: false })
        try {
            const token = localStorage.getItem("token") || sessionStorage.getItem("token")
            const response = await fetch(getApiUrl(ENDPOINTS.OBSERVATION_REPORT_PDF(observationId)), {
                method: "GET",
                headers: {
                    Accept: "application/pdf",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
            })

            if (!response.ok) {
                const isJson = response.headers.get("content-type")?.includes("application/json")
                const responseBody = isJson ? await response.json() : await response.text()
                const message = response.status === 401
                    ? "Your session has expired. Sign in again to download this report."
                    : response.status === 403
                        ? "You are not authorized to download this report."
                        : getApiErrorMessage(responseBody, response.statusText || "PDF download failed.")
                throw new Error(message)
            }

            if (!response.headers.get("content-type")?.includes("application/pdf")) {
                throw new Error("The report endpoint did not return a PDF.")
            }
            const blob = await response.blob()
            const downloadUrl = URL.createObjectURL(blob)
            const link = document.createElement("a")
            link.href = downloadUrl
            link.download = `observation-${observationId}.pdf`
            document.body.appendChild(link)
            link.click()
            link.remove()
            window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
            setReportFeedback({ message: `Report for observation ${observationId} downloaded.`, isError: false })
        } catch (error) {
            console.error("Observation report download failed:", error)
            setReportFeedback({
                message: error.message || "Could not download the report. Please try again.",
                isError: true,
            })
        } finally {
            setDownloadingObservationId("")
        }
    }

    return (
        <>
            <TitleBar title="Reports" />

            <form className="card" onSubmit={handleSearch}>
                <div className="grid mb-15">
                    <div className="form-group">
                        <label htmlFor="report-from-date">From date</label>
                        <input
                            id="report-from-date"
                            type="date"
                            required
                            value={filters.fromDate}
                            onChange={(event) => updateFilter("fromDate", event.target.value)}
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="report-to-date">To date</label>
                        <input
                            id="report-to-date"
                            type="date"
                            required
                            value={filters.toDate}
                            onChange={(event) => updateFilter("toDate", event.target.value)}
                        />
                    </div>
                    <CatalogSelect
                        id="report-business-unit"
                        label="Business Unit"
                        options={catalogs.businessUnits}
                        loading={loading.businessUnits}
                        error={errors.businessUnits}
                        value={filters.businessUnitId}
                        onChange={(value) => updateFilter("businessUnitId", value)}
                    />
                    <CatalogSelect
                        id="report-plant"
                        label="Plant"
                        options={catalogs.plants}
                        loading={loading.plants}
                        error={errors.plants}
                        value={filters.plantId}
                        onChange={(value) => updateFilter("plantId", value)}
                    />
                    <CatalogSelect
                        id="report-department"
                        label="Department"
                        options={catalogs.departments}
                        loading={loading.departments}
                        error={errors.departments}
                        value={filters.departmentId}
                        onChange={(value) => updateFilter("departmentId", value)}
                    />
                    <div className="btn-group itemEnd">
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={loading.searching}
                        >
                            {loading.searching ? "Searching..." : "Search"}
                        </button>
                    </div>
                </div>
                {reportFeedback.message && (
                    <p role={reportFeedback.isError ? "alert" : "status"}>{reportFeedback.message}</p>
                )}
            </form>

            {hasSearched && (
                <div className="card">
                    <h3 className="mb-15">Search Results ({results.length})</h3>
                    {results.length === 0 ? (
                        <p>No observations found for the selected filters.</p>
                    ) : (
                        <div className="table-wrapper">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Observation ID</th>
                                        <th>Plant</th>
                                        <th>Department</th>
                                        <th>Type</th>
                                        <th>Date</th>
                                        <th>Risk</th>
                                        <th>Status</th>
                                        <th>Before / After</th>
                                        <th>Report</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {results.map((observation, index) => {
                                        const observationId = pick(
                                            observation,
                                            ["observation_id", "observationId", "id"]
                                        )
                                        return (
                                            <tr key={observationId ?? index}>
                                                <td>{observationId ?? "-"}</td>
                                                <td>{pick(observation, ["plant_name", "plant"], "-")}</td>
                                                <td>{pick(observation, ["department_name", "department"], "-")}</td>
                                                <td>{pick(observation, ["observation_type", "type"], "-")}</td>
                                                <td>{formatDateTime(pick(observation, ["occurred_at", "created_at"]))}</td>
                                                <td>{pick(observation, ["risk_level", "risk"], "-")}</td>
                                                <td>{pick(observation, ["status"], "-")}</td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="btnView"
                                                        disabled={!observationId || Boolean(loadingEvidenceObservationId)}
                                                        onClick={() => handleViewEvidence(observation)}
                                                    >
                                                        {loadingEvidenceObservationId === String(observationId)
                                                            ? "Loading..."
                                                            : "View Images"}
                                                    </button>
                                                </td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="btn btn-primary"
                                                        disabled={!observationId || Boolean(downloadingObservationId)}
                                                        onClick={() => handleDownloadReport(observation)}
                                                    >
                                                        {downloadingObservationId === String(observationId)
                                                            ? "Downloading..."
                                                            : "Download PDF"}
                                                    </button>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {evidencePreview && (
                <div className="modalBackdrop">
                    <div className="popupModal" role="dialog" aria-modal="true" aria-labelledby="evidence-preview-title">
                        <div className="modalHeader">
                            <h2 id="evidence-preview-title">
                                Before / After Images — Observation {evidencePreview.observationId}
                            </h2>
                            <button
                                type="button"
                                title="Close"
                                onClick={() => setEvidencePreview(null)}
                            >
                                Close
                            </button>
                        </div>
                        <div className="modalBody">
                            <div className="grid mb-15">
                                {[
                                    ["Before", evidencePreview.before],
                                    ["After", evidencePreview.after],
                                    ...(evidencePreview.other.length ? [["Evidence", evidencePreview.other]] : []),
                                ].map(([label, images]) => (
                                    <section className="form-group" key={label}>
                                        <h3>{label}</h3>
                                        {images.length ? images.map((image) => (
                                            <figure key={image.url}>
                                                <img
                                                    src={image.url}
                                                    alt={`${image.label || label} evidence: ${image.name}`}
                                                    style={{
                                                        display: "block",
                                                        maxWidth: "100%",
                                                        maxHeight: "60vh",
                                                        objectFit: "contain",
                                                    }}
                                                />
                                                <figcaption>{image.name}</figcaption>
                                            </figure>
                                        )) : <p>No {label.toLowerCase()} images uploaded.</p>}
                                    </section>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

        </>
    )
}
