export const getRoleDisplayName = (roleName) => {
    const name = String(roleName ?? '')
    const normalizedName = name.trim().replace(/[\s_-]/g, '').toLowerCase()

    if (normalizedName === 'teamlead') return 'Safety Officer'
    if (normalizedName === 'employee') return 'Team Lead'
    return name
}
