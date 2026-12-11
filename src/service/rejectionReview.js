const getReviewStorageKey = (observationId) => `rejection-review:${observationId}`

export const saveRejectionReview = (observationId, review) => {
    if (!observationId) return

    const key = getReviewStorageKey(observationId)
    const value = String(review ?? '').trim()
    if (value) {
        window.sessionStorage.setItem(key, value)
    } else {
        window.sessionStorage.removeItem(key)
    }
}

export const getSavedRejectionReview = (observationId) => {
    if (!observationId) return ''
    return window.sessionStorage.getItem(getReviewStorageKey(observationId)) || ''
}
