import { ENDPOINTS } from '../config/apiConfig'
import { getRequest } from './apiService'

const pick = (object, keys, fallback = '') => {
    for (const key of keys) {
        if (object?.[key] !== undefined && object[key] !== null) return object[key]
    }
    return fallback
}

const isPlaceholderName = (name) => !name
    || /^\d+$/.test(String(name).trim())
    || /^employee\s*#\s*[\w-]+$/i.test(String(name).trim())

export const getPersonName = (person) => {
    if (typeof person === 'string') {
        const name = person.trim()
        return isPlaceholderName(name) ? '' : name
    }
    if (!person || typeof person !== 'object') return ''

    const name = pick(person, [
        'name',
        'full_name',
        'fullName',
        'employee_name',
        'employeeName',
        'employee_display_name',
        'employeeDisplayName',
        'user_name',
        'username',
        'display_name',
        'displayName',
    ])
    if (!isPlaceholderName(name)) return String(name).trim()

    const fullName = [pick(person, ['first_name', 'firstName']), pick(person, ['last_name', 'lastName'])]
        .filter(Boolean)
        .join(' ')
    if (fullName) return fullName

    return getPersonName(pick(person, ['user', 'employee', 'profile', 'details', 'reported_by_user', 'reportedByUser']))
}

export const getReporterId = (observation) => {
    const userId = pick(observation, [
        'reported_by_user_id',
        'reportedByUserId',
        'user_id',
        'userId',
        'created_by_id',
        'createdById',
    ])
    if (userId !== '') return userId

    const reporter = pick(observation, ['reported_by', 'reportedBy'])
    if (reporter && typeof reporter === 'object') {
        const reporterUserId = pick(reporter, ['user_id', 'userId', 'id'])
        if (reporterUserId !== '') return reporterUserId
        const reporterId = pick(reporter, ['employee_id', 'employeeId'])
        if (reporterId !== '') return reporterId
    }

    const reporterId = pick(observation, ['reported_by_id', 'reportedById', 'employee_id', 'employeeId'])
    if (reporterId !== '') return reporterId

    const reporterValue = reporter === undefined || reporter === null ? '' : String(reporter).trim()
    const placeholderId = reporterValue.match(/^employee\s*#\s*([\w-]+)$/i)
    if (placeholderId) return placeholderId[1]
    return /^\d+$/.test(reporterValue) ? reporterValue : ''
}

export const getReporterName = (observation) => {
    const directName = pick(observation, [
        'reported_by_name',
        'reportedByName',
        'reported_by_full_name',
        'reportedByFullName',
        'employee_name',
        'employeeName',
        'created_by_name',
        'createdByName',
    ])
    const directReporterName = getPersonName(directName)
    if (directReporterName) return directReporterName

    const reporter = pick(observation, ['reported_by', 'reportedBy'])
    const reporterName = getPersonName(reporter)
    if (reporterName) return reporterName

    const relatedPerson = pick(observation, [
        'employee',
        'reported_employee',
        'reportedEmployee',
        'reporter',
        'created_by_user',
        'createdByUser',
        'created_by',
        'createdBy',
        'user',
    ])
    const relatedName = getPersonName(relatedPerson)
    if (relatedName) return relatedName

    const reporterId = getReporterId(observation)
    return reporterId ? `Employee #${reporterId}` : '-'
}

export const resolveReporterNames = async (rows) => {
    const reporterIds = [...new Set(rows
        .filter((row) => getReporterName(row).startsWith('Employee #'))
        .map(getReporterId)
        .filter(Boolean)
        .map(String))]

    const reporterNames = new Map()
    await Promise.all(reporterIds.map(async (reporterId) => {
        try {
            const response = await getRequest(ENDPOINTS.USER_BY_ID(reporterId))
            const name = getPersonName(response?.data ?? response)
            if (name) reporterNames.set(reporterId, name)
        } catch (error) {
            console.error(`Reporter name for user ${reporterId} could not be loaded:`, error)
        }
    }))

    return rows.map((row) => {
        const reporterId = getReporterId(row)
        const name = reporterId ? reporterNames.get(String(reporterId)) : ''
        return name ? { ...row, reported_by_name: name } : row
    })
}
