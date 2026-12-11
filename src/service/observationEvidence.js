import { API_HOST, ENDPOINTS, getApiUrl } from '../config/apiConfig'
import { getImageRequest, getRequest } from './apiService'

const pick = (object, keys) => {
    for (const key of keys) {
        if (object?.[key] !== undefined && object[key] !== null && object[key] !== '') {
            return object[key]
        }
    }
    return ''
}

const getFileEndpoint = (fileUrl) => {
    try {
        const parsedUrl = new URL(fileUrl, API_HOST)
        return `${parsedUrl.pathname}${parsedUrl.search}`
    } catch {
        return String(fileUrl).replace(/\\/g, '/')
    }
}

const fetchBlob = async (endpoint) => {
    const url = getApiUrl(endpoint)
    if (new URL(url, API_HOST).origin === new URL(API_HOST).origin) {
        return getImageRequest(endpoint, {}, 'blob')
    }

    const response = await fetch(url)
    if (!response.ok) throw new Error(`Evidence request failed: ${response.status}`)
    return response.blob()
}

const ensureMediaBlob = async (blob) => {
    if (blob.type.includes('json')) {
        const response = await blob.text()
        try {
            const data = JSON.parse(response)
            throw new Error(data.detail ?? data.message ?? 'The server returned an invalid evidence response.')
        } catch (error) {
            if (error instanceof SyntaxError) {
                throw new Error(response || 'The server returned an invalid evidence response.')
            }
            throw error
        }
    }
    return blob
}

export const getObservationEvidenceBlob = async (observationId, attachment) => {
    const attachmentId = pick(attachment, ['attachment_id', 'attachmentId', 'id'])
    if (!observationId || !attachmentId) {
        throw new Error('Evidence attachment ID is missing.')
    }

    const fileType = String(pick(attachment, ['file_type', 'fileType', 'mime_type', 'mimeType'])).toUpperCase()
    if (fileType !== 'VIDEO' && !fileType.startsWith('VIDEO/')) {
        const fileUrl = pick(attachment, [
            'file_url',
            'fileUrl',
            'download_url',
            'downloadUrl',
            'url',
            'file_path',
            'filePath',
        ])
        const endpoints = [
            ENDPOINTS.OBSERVATION_ATTACHMENT(observationId, attachmentId),
            fileUrl ? getFileEndpoint(String(fileUrl)) : '',
            fileUrl ? String(fileUrl) : '',
        ]
            .filter(Boolean)
            .map(getApiUrl)
            .filter((endpoint, index, list) => list.indexOf(endpoint) === index)
        const errors = []

        for (const endpoint of endpoints) {
            try {
                return ensureMediaBlob(await fetchBlob(endpoint))
            } catch (error) {
                errors.push(error.message)
            }
        }

        throw new Error(`Image could not be loaded: ${errors.join('; ')}`)
    }

    const playbackResponse = await getRequest(
        ENDPOINTS.OBSERVATION_ATTACHMENT_PLAYBACK_URL(observationId, attachmentId)
    )
    const playback = playbackResponse?.data?.playback
        ?? playbackResponse?.playback
        ?? playbackResponse?.data
        ?? playbackResponse
    const playbackUrl = typeof playback === 'string'
        ? playback
        : pick(playback, ['playback_url', 'playbackUrl', 'stream_url', 'streamUrl', 'url', 'file_url', 'download_url', 'signed_url'])
    const ticket = pick(playback, ['ticket', 'playback_ticket', 'playbackTicket'])
    const endpoint = playbackUrl || (ticket
        ? ENDPOINTS.OBSERVATION_ATTACHMENT_STREAM(observationId, attachmentId, ticket)
        : '')

    if (!endpoint) throw new Error('The server did not provide an evidence playback URL.')

    return ensureMediaBlob(await fetchBlob(endpoint))
}
