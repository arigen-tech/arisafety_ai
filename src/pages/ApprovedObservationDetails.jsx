import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { TitleBar } from '../components/UI/TitleBar'
import { getRequest } from '../service/apiService'
import { getObservationEvidenceBlob } from '../service/observationEvidence'
import { ENDPOINTS } from '../config/apiConfig'
import { AppAlert } from '../appAlert'

const pick = (object, keys, fallback = '') => {
    for (const key of keys) {
        if (object?.[key] !== undefined && object[key] !== null) return object[key]
    }
    return fallback
}

const display = (value) => value === undefined || value === null || value === '' ? '-' : String(value)

const formatDateTime = (value) => {
    if (!value) return '-'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return String(value)
    return date.toLocaleString('en-GB')
}

const getObservation = (response) => {
    const data = response?.data ?? response
    return data?.observation ?? data
}

const getAttachmentName = (attachment, observationId) => {
    const name = pick(attachment, ['file_name', 'filename', 'name'])
    if (name) return String(name)
    const path = String(pick(attachment, ['file_path', 'file_url']))
    return path.split(/[?#]/)[0].split(/[\\/]/).pop() || `Observation ${observationId} image`
}

export const ApprovedObservationDetails = () => {
    const navigate = useNavigate()
    const { id } = useParams()
    const [observation, setObservation] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [preview, setPreview] = useState(null)
    const [loadingBeforeAfter, setLoadingBeforeAfter] = useState(false)

    useEffect(() => {
        let ignore = false

        const loadObservation = async () => {
            setLoading(true)
            setError('')
            try {
                const response = await getRequest(ENDPOINTS.OBSERVATION(id))
                if (!ignore) setObservation(getObservation(response))
            } catch (requestError) {
                console.error('Approved observation could not be loaded:', requestError)
                if (!ignore) setError('Could not load this observation. Please try again.')
            } finally {
                if (!ignore) setLoading(false)
            }
        }

        if (id) {
            loadObservation()
        } else {
            setError('Observation ID is missing.')
            setLoading(false)
        }

        return () => { ignore = true }
    }, [id])

    const openEvidence = async (attachment) => {
        try {
            const blob = await getObservationEvidenceBlob(id, attachment)
            setPreview({
                mode: 'single',
                url: URL.createObjectURL(blob),
                name: getAttachmentName(attachment, id),
                type: String(attachment.file_type || '').toUpperCase(),
            })
        } catch (requestError) {
            console.error('Approved observation evidence could not be loaded:', requestError)
            AppAlert.fire({ icon: 'error', title: 'Could not open evidence', text: requestError.message || 'The evidence file could not be opened.' })
        }
    }

    const openBeforeAfterEvidence = async () => {
        const imageGroups = { before: [], after: [] }
        setLoadingBeforeAfter(true)
        try {
            for (const [evidenceType, group] of [['PRE', 'before'], ['POST', 'after']]) {
                const evidence = attachments.filter(
                    (attachment) => String(attachment.evidence_type || '').toUpperCase() === evidenceType
                )
                for (const attachment of evidence) {
                    const blob = await getObservationEvidenceBlob(id, attachment)
                    imageGroups[group].push({
                        url: URL.createObjectURL(blob),
                        name: getAttachmentName(attachment, id),
                    })
                }
            }
            setPreview({ mode: 'before-after', observationId: id, ...imageGroups })
        } catch (requestError) {
            Object.values(imageGroups).flat().forEach(({ url }) => URL.revokeObjectURL(url))
            console.error('Before/after evidence could not be loaded:', requestError)
            AppAlert.fire({
                icon: 'error',
                title: 'Could not open evidence',
                text: requestError.message || 'The evidence images could not be opened.',
            })
        } finally {
            setLoadingBeforeAfter(false)
        }
    }

    const closePreview = () => {
        if (preview?.mode === 'before-after') {
            preview.before.concat(preview.after).forEach(({ url }) => URL.revokeObjectURL(url))
        } else if (preview?.url) {
            URL.revokeObjectURL(preview.url)
        }
        setPreview(null)
    }

    useEffect(() => () => {
        if (preview?.mode === 'before-after') {
            preview.before.concat(preview.after).forEach(({ url }) => URL.revokeObjectURL(url))
        } else if (preview?.url) {
            URL.revokeObjectURL(preview.url)
        }
    }, [preview])

    const ai = observation?.ai_analysis || {}
    const hazards = Array.isArray(observation?.ai_hazards) && observation.ai_hazards.length
        ? observation.ai_hazards
        : ai.hazards || []
    const recommendations = [
        ...(observation?.ai_recommendations || []),
        ...hazards.flatMap((hazard) => hazard.recommendations || []),
    ]
    const ppe = ai.ppe || {}
    const attachments = Array.isArray(observation?.attachments) ? observation.attachments : []
    const beforeEvidence = attachments.filter(
        (attachment) => String(attachment.evidence_type || '').toUpperCase() === 'PRE'
    )
    const afterEvidence = attachments.filter(
        (attachment) => String(attachment.evidence_type || '').toUpperCase() === 'POST'
    )
    const capa = observation?.capa_recommendation ?? observation?.capaRecommendation ?? {}
    const ppeRows = [
        { label: 'Helmet', ok: ppe.helmet },
        { label: 'Safety Glasses', ok: ppe.goggles },
        { label: 'Safety Footwear', ok: ppe.boots },
        { label: 'Gloves', ok: ppe.gloves },
        { label: 'Safety Vest', ok: ppe.vest },
    ]

    return (
        <>
            <div className='title-bar'>
                <button type='button' className="btnBack" onClick={() => navigate(-1)}></button>
                <TitleBar title="Approved Observation" />
            </div>

            {loading ? (
                <div className="card text-center">Loading observation...</div>
            ) : error ? (
                <div className="card text-center" role="alert">{error}</div>
            ) : observation ? (
                <>
                    <div className="card mb-20">
                        <div className="grid mb-10">
                            <div className="form-group">
                                <label>Observation ID</label>
                                <input type="text" value={display(pick(observation, ['observation_id', 'observation_code', 'id']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Observation Type</label>
                                <input type="text" value={display(pick(observation, ['observation_type']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Business Unit</label>
                                <input type="text" value={display(pick(observation, ['business_unit_name', 'business_unit']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Plant</label>
                                <input type="text" value={display(pick(observation, ['plant_name', 'plant']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Department</label>
                                <input type="text" value={display(pick(observation, ['department_name', 'department']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Area</label>
                                <input type="text" value={display(pick(observation, ['area_name', 'area']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Location</label>
                                <input type="text" value={display(pick(observation, ['location_name', 'location']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Observation Date &amp; Time</label>
                                <input type="text" value={formatDateTime(pick(observation, ['occurred_at', 'created_at', 'observation_date', 'reported_at']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Reported By</label>
                                <input type="text" value={display(pick(observation, ['reported_by', 'reported_by_name', 'employee_name', 'employee_id', 'created_by']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Description</label>
                                <textarea disabled readOnly value={display(pick(observation, ['description']))} />
                            </div>
                        </div>
                    </div>

                    <div className="card mb-20">
                        <h3 className='mb-10'>Field Officer Before &amp; After Evidence</h3>
                        <div className="grid mb-15">
                            <div className="form-group">
                                <label>Before Correction</label>
                                {beforeEvidence.length ? beforeEvidence.map((attachment) => (
                                    <div key={attachment.attachment_id ?? attachment.file_path}>
                                        {getAttachmentName(attachment, id)}
                                    </div>
                                )) : <p>No before evidence uploaded.</p>}
                            </div>
                            <div className="form-group">
                                <label>After Correction</label>
                                {afterEvidence.length ? afterEvidence.map((attachment) => (
                                    <div key={attachment.attachment_id ?? attachment.file_path}>
                                        {getAttachmentName(attachment, id)}
                                    </div>
                                )) : <p>No after evidence uploaded.</p>}
                            </div>
                            <div className="form-group">
                                <label>Field Officer Remarks</label>
                                <textarea disabled readOnly value={display(pick(
                                    observation?.field_officer_submission,
                                    ['remarks'],
                                ))} />
                            </div>
                        </div>
                        <button
                            type="button"
                            className="btnView"
                            disabled={loadingBeforeAfter || (!beforeEvidence.length && !afterEvidence.length)}
                            onClick={openBeforeAfterEvidence}
                        >
                            {loadingBeforeAfter ? 'Loading...' : 'View Images'}
                        </button>
                    </div>

                    <div className="card mb-20">
                        <div className='titleInner'>
                            <h3>Evidence</h3>
                            <p>View supporting documents, images and videos related to this record.</p>
                        </div>
                        <div className="table-wrapper mb-10">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Evidence Type</th>
                                        <th>File Name</th>
                                        <th className='text-center'>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {attachments.length === 0 ? (
                                        <tr><td colSpan={3} className="text-center">No evidence uploaded</td></tr>
                                    ) : attachments.map((attachment) => {
                                        const isVideo = String(attachment.file_type).toUpperCase() === 'VIDEO'
                                        const evidenceType = String(attachment.evidence_type || '').toUpperCase()
                                        const isBeforeAfter = ['PRE', 'POST'].includes(evidenceType)
                                        const evidenceLabel = evidenceType === 'PRE'
                                            ? 'Before Correction'
                                            : evidenceType === 'POST'
                                                ? 'After Correction'
                                                : isVideo ? 'Video' : 'Image'
                                        return (
                                            <tr key={attachment.attachment_id ?? attachment.file_path}>
                                                <td>{evidenceLabel}</td>
                                                <td>{getAttachmentName(attachment, id)}</td>
                                                <td className='text-center'>
                                                    <button
                                                        type="button"
                                                        className={isVideo ? 'btn-primary' : 'btnView'}
                                                        onClick={() => isBeforeAfter ? openBeforeAfterEvidence() : openEvidence(attachment)}
                                                        disabled={isBeforeAfter && loadingBeforeAfter}
                                                    >
                                                        <span>{isVideo ? 'Play' : isBeforeAfter ? loadingBeforeAfter ? 'Loading...' : 'View Images' : 'View'}</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="card mb-20">
                        <h3 className='mb-10'>CAPA Recommendation</h3>
                        <div className="grid mb-15">
                            <div className="form-group">
                                <label>Corrective Action</label>
                                <textarea disabled readOnly value={display(pick(capa, ['corrective_action', 'correctiveAction']))} />
                            </div>
                            <div className="form-group">
                                <label>Preventive Action</label>
                                <textarea disabled readOnly value={display(pick(capa, ['preventive_action', 'preventiveAction']))} />
                            </div>
                            <div className="form-group">
                                <label>Department</label>
                                <input type="text" value={display(pick(capa, ['department_name', 'departmentName', 'department'], pick(observation, ['department_name', 'department'])))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Responsible Person</label>
                                <input type="text" value={display(pick(capa, ['responsible_person_name', 'responsiblePersonName', 'responsible_person_id']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Target Date</label>
                                <input type="text" value={display(pick(capa, ['target_date', 'targetDate']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Priority</label>
                                <input type="text" value={display(pick(capa, ['priority']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>AI Suggestions</label>
                                <textarea disabled readOnly value={display(pick(capa, ['ai_suggestions', 'aiSuggestions']))} />
                            </div>
                        </div>
                    </div>

                    <div className="card mb-20">
                        <h3 className='mb-10'>AI Analysis</h3>
                        <div className="grid mb-20">
                            <div className="form-group">
                                <label>AI Finding</label>
                                <textarea disabled readOnly value={hazards.length ? hazards.map((hazard) => hazard.type).join(', ') : '-'} />
                            </div>
                            <div className="form-group">
                                <label>AI Classification</label>
                                <textarea disabled readOnly value={display(pick(observation, ['observation_type']))} />
                            </div>
                            <div className="form-group">
                                <label>Detected Condition</label>
                                <textarea disabled readOnly value={display(ai.message)} />
                            </div>
                            <div className="form-group">
                                <label>Risk Indication</label>
                                <input type="text" value={display(pick(observation, ['risk_level', 'risk']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Confidence</label>
                                <input type="text" value={display(pick(observation, ['ai_confidence', 'confidence']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>AI Observation Summary</label>
                                <textarea disabled readOnly value={display(pick(observation, ['ai_summary', 'summary']))} />
                            </div>
                        </div>
                        <h4 className='mb-10'>PPE Analysis</h4>
                        <div className="table-wrapper mb-10">
                            <table>
                                <thead><tr><th><b>PPE Item</b></th><th className='text-center'>Action</th></tr></thead>
                                <tbody>
                                    {ppeRows.map(({ label, ok }) => (
                                        <tr key={label}>
                                            <td><b>{label}</b></td>
                                            <td className='text-center'>
                                                {ok === undefined
                                                    ? '-'
                                                    : ok
                                                        ? <span className='approved'>✓&nbsp; Detected</span>
                                                        : <span className='rejected'>✕&nbsp; Missing</span>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="card mb-20">
                        <h3 className='mb-10'>AI Recommendation</h3>
                        <div className="grid mb-15">
                            <div className="form-group">
                                <label>Recommended Action</label>
                                <textarea disabled readOnly value={recommendations.length ? recommendations.join('\n') : '-'} />
                            </div>
                            <div className="form-group">
                                <label>Risk Priority</label>
                                <input type="text" value={display(pick(observation, ['risk_level', 'risk']))} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>Recommended Action Type</label>
                                <input type="text" value={recommendations.length ? 'Corrective Action' : '-'} disabled readOnly />
                            </div>
                            <div className="form-group">
                                <label>AI Recommendation</label>
                                <textarea disabled readOnly value={hazards.length ? hazards.map((hazard) => hazard.description).join('\n') : '-'} />
                            </div>
                        </div>
                    </div>
                </>
            ) : null}

            <div className="d-flex">
                <button type="button" className="btn btn-gray" onClick={() => navigate(-1)}>Back</button>
            </div>

            {preview && (
                <div className="modalBackdrop">
                    <div
                        className={`popupModal${preview.mode === 'before-after' ? '' : ' ms-model'}`}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="evidence-preview-title"
                    >
                        <div className="modalHeader">
                            <h2 id="evidence-preview-title">{preview.mode === 'before-after'
                                ? `Before / After Images — Observation ${preview.observationId}`
                                : preview.name}</h2>
                            <button type="button" title="Close" onClick={closePreview}>Close</button>
                        </div>
                        <div className="modalBody">
                            {preview.mode === 'before-after' ? (
                                <div className="grid mb-15">
                                    {[
                                        ['Before', preview.before],
                                        ['After', preview.after],
                                    ].map(([label, images]) => (
                                        <section className="form-group" key={label}>
                                            <h3>{label}</h3>
                                            {images.length ? images.map((image) => (
                                                <figure key={image.url}>
                                                    <img
                                                        src={image.url}
                                                        alt={`${label} evidence: ${image.name}`}
                                                        style={{
                                                            display: 'block',
                                                            maxWidth: '100%',
                                                            maxHeight: '60vh',
                                                            objectFit: 'contain',
                                                        }}
                                                    />
                                                    <figcaption>{image.name}</figcaption>
                                                </figure>
                                            )) : <p>No {label.toLowerCase()} images uploaded.</p>}
                                        </section>
                                    ))}
                                </div>
                            ) : preview.type === 'VIDEO'
                                ? <video src={preview.url} controls autoPlay style={{ maxWidth: '100%' }} />
                                : <img src={preview.url} alt={preview.name} style={{ maxWidth: '100%' }} />}
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}
