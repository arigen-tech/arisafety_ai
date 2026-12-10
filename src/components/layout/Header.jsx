import React, { useEffect, useMemo, useState } from 'react'
import { FaRegUserCircle } from 'react-icons/fa'
import { FaEarthAmericas } from 'react-icons/fa6'
import { PiUserSwitchFill } from 'react-icons/pi'
import { Link, useNavigate } from 'react-router-dom'
import { AppAlert } from '../../appAlert'
import { getRequest, postRequest } from '../../service/apiService' 
import {
  getLatestNotifications,
  markNotificationRead
} from '../../service/notificationService'
import { ENDPOINTS } from '../../config/apiConfig'
import { clearAuthSession } from '../../service/authService'
import { getRoleDisplayName } from '../../service/roleDisplay'

const toArray = (json) => (Array.isArray(json) ? json : json?.data || json?.items || json?.rows || [])
let rolesRequest

const getRoles = () => {
  if (!rolesRequest) {
    rolesRequest = getRequest(ENDPOINTS.CATALOG_ROLE)
      .then(toArray)
      .catch((error) => {
        rolesRequest = null
        throw error
      })
  }
  return rolesRequest
}

// "Safety Officer" -> "SO", "Admin" -> "AD", "Field Officer" -> "FO"
const getInitials = (name = '') => {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '--'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

// localStorage se logged-in user safely read karo
const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user')) || {}
  } catch {
    return {}
  }
}

export const Header = ({
  onShowSideMenu,
  language,
  onLanguageSelect,
  isTranslating,
  translationError,
}) => {
  const navigate = useNavigate()
  const [roles, setRoles] = useState([])
  const [rolesLoading, setRolesLoading] = useState(true)
  const [rolesError, setRolesError] = useState('')
  const [roleSwitching, setRoleSwitching] = useState(false)
  const [roleSwitchError, setRoleSwitchError] = useState('')
  // Notification states
const [notifications, setNotifications] = useState([])
const [unreadCount, setUnreadCount] = useState(0)
const [notificationsLoading, setNotificationsLoading] = useState(true)
const [notificationsError, setNotificationsError] = useState('')
const [notificationsOpen, setNotificationsOpen] = useState(false)
const [readingNotificationId, setReadingNotificationId] = useState(null)
const [soundEnabled, setSoundEnabled] = useState(true)


  const user = useMemo(getStoredUser, [])

  // login ke time ka role default hoga, dropdown se change bhi ho sakta hai
  const [selectedRoleId, setSelectedRoleId] = useState(
    () => localStorage.getItem('selectedRoleId') || String(user.role_id ?? '')
  )
  const [selectedRoleName, setSelectedRoleName] = useState(
    () => localStorage.getItem('selectedRoleName') || user.role_name || ''
  )
  // ================= NOTIFICATION FUNCTIONS =================

  // Fetch notifications from PostgreSQL backend
const playHighRiskAlert = () => {
  if (!soundEnabled) return

  try {
    const audio = new Audio('/sounds/high-risk-alert.mp3')
    audio.volume = 0.7

    audio.play().catch((error) => {
      console.warn('Alert sound could not be played:', error)
    })
  } catch (error) {
    console.warn('Alert sound error:', error)
  }
}  

  const loadNotifications = async ({ silent = false } = {}) => {
  if (!silent) {
    setNotificationsLoading(true)
  }

  try {
    const result = await getLatestNotifications(5)

    const newItems = Array.isArray(result.items)
      ? result.items
      : []

    // Check for newly arrived HIGH-risk notifications
    if (silent && notifications.length > 0) {
      const previousIds = new Set(
        notifications.map((notification) => notification.id)
      )

      const newHighRiskNotification = newItems.find(
        (notification) =>
          !previousIds.has(notification.id) &&
          String(notification.type).toUpperCase() === 'HIGH' &&
          !notification.is_read
      )

      if (newHighRiskNotification) {
        playHighRiskAlert()
      }
    }

    setNotifications(newItems)
    setUnreadCount(Number(result.unreadCount) || 0)
    setNotificationsError('')

  } catch (error) {
    console.error('Notification loading error:', error)

    setNotificationsError(
      error.message || 'Notifications could not be loaded.'
    )
  } finally {
    if (!silent) {
      setNotificationsLoading(false)
    }
  }
}


  // Load notifications when Header opens
  // Initial load + automatic refresh every 5 minutes
useEffect(() => {
  // Load notifications immediately
  loadNotifications()

  // Refresh notifications every 5 minutes
  const notificationInterval = window.setInterval(() => {
    loadNotifications({ silent: true })
  }, 5 * 60 * 1000)

  // Clean up timer when component unmounts
  return () => {
    window.clearInterval(notificationInterval)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [])
  // Mark notification as read
  const handleNotificationRead = async (notification) => {
    if (
      notification.is_read ||
      readingNotificationId === notification.id
    ) {
      return
    }

    setReadingNotificationId(notification.id)
    setNotificationsError('')

    try {
      await markNotificationRead(notification.id)

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item
        )
      )

      setUnreadCount((count) => Math.max(0, count - 1))

    } catch (error) {
      console.error('Mark as read error:', error)

      setNotificationsError(
        error.message || 'Could not mark notification as read.'
      )
    } finally {
      setReadingNotificationId(null)
    }
  }

  // ================= END NOTIFICATION FUNCTIONS =================

  
  useEffect(() => {
    let ignore = false


    const loadRoles = async () => {
      try {
        const list = await getRoles()
        if (ignore) return ``
        setRoles(list)

        // agar name saved nahi hai to API list se id match karke nikal lo
        if (!selectedRoleName && selectedRoleId) {
          const match = list.find((r) => String(r.role_id) === String(selectedRoleId))
          if (match) setSelectedRoleName(match.role_name)
        }
      } catch (err) {
        if (ignore) return
        console.error(err)
        setRolesError(err.message || 'Roles load nahi ho paye')
      } finally {
        if (!ignore) setRolesLoading(false)
      }
    }
    loadRoles()
    return () => { ignore = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleRoleSelect = async (e, role) => {
    e.preventDefault()
    if (roleSwitching || String(role.role_id) === String(selectedRoleId)) return

    setRoleSwitching(true)
    setRoleSwitchError('')

    try {
      const response = await postRequest(ENDPOINTS.SWITCH_ROLE, {
        role_id: Number(role.role_id),
      })
      const activeRoleId = String(response.active_role_id)
      const activeRoleName = response.active_role_name
      const storedUser = getStoredUser()

      localStorage.setItem('token', response.access_token)
      localStorage.setItem('expires_at', response.expires_at)
      localStorage.setItem('selectedRoleId', activeRoleId)
      localStorage.setItem('selectedRoleName', activeRoleName)
      localStorage.setItem(
        'user',
        JSON.stringify({
          ...storedUser,
          user_id: response.user_id,
          role_id: response.active_role_id,
          role_name: activeRoleName,
        })
      )

      setSelectedRoleId(activeRoleId)
      setSelectedRoleName(activeRoleName)
      window.location.assign('/dashboard')
    } catch (err) {
      setRoleSwitchError(err.message || 'Role switch nahi ho paya')
    } finally {
      setRoleSwitching(false)
    }
  }

  const displayName = getRoleDisplayName(selectedRoleName || 'User')

  const handleLogout = async (event) => {
    event.preventDefault()
    const result = await AppAlert.fire({
      icon: 'warning',
      title: 'Log out?',
      text: 'Are you sure you want to log out of your account?',
      showCancelButton: true,
      confirmButtonText: 'Log out',
      cancelButtonText: 'Stay signed in',
      reverseButtons: true,
    })

    if (!result.isConfirmed) return

    clearAuthSession()
    navigate('/', { replace: true })
  }

  return (
    <>
      <header>
        <div className="header-flex">
          <div className="itemsLeft">
            <button className="menuBtn" onClick={onShowSideMenu}>
              <img src="images/icons/hamburger-icon.svg" alt="icon" />
            </button>
            <h1>AI Safety System</h1>
          </div>

          <div className="itemsRight">
            {/* Language */}
            <div className="user-profile noLine">
              <a href="#" onClick={(e) => e.preventDefault()}>
                <span className="icons"><FaEarthAmericas /></span>
                <div className="user-info"><span>Language</span></div>
              </a>
              <div className="user-dropdown">
                <div className="items">
                  <a
                    href="#"
                    className={language === 'Hindi' ? 'active' : ''}
                    aria-current={language === 'Hindi' ? 'true' : undefined}
                    onClick={(e) => {
                      e.preventDefault()
                      onLanguageSelect('Hindi')
                    }}
                  >
                    <span>&#x1F1EE;&#x1F1F3;</span>
                    <span>Hindi</span>
                  </a>
                  <a
                    href="#"
                    className={language === 'English' ? 'active' : ''}
                    aria-current={language === 'English' ? 'true' : undefined}
                    onClick={(e) => {
                      e.preventDefault()
                      onLanguageSelect('English')
                    }}
                  >
                    <span>&#x1F1FA;&#x1F1F8;</span>
                    <span>English</span>
                  </a>
                  <a
                    href="#"
                    className={language === 'Marathi' ? 'active' : ''}
                    aria-current={language === 'Marathi' ? 'true' : undefined}
                    onClick={(e) => {
                      e.preventDefault()
                      onLanguageSelect('Marathi')
                    }}
                  >
                    <span>&#x1F1EE;&#x1F1F3;</span>
                    <span>Marathi</span>
                  </a>
                  {isTranslating && (
                    <a href="#" onClick={(e) => e.preventDefault()} role="status">
                      <span>Translating...</span>
                    </a>
                  )}
                  {translationError && (
                    <a href="#" onClick={(e) => e.preventDefault()} role="alert">
                      <span>{translationError}</span>
                    </a>
                  )}
                  {translationError.startsWith('Your session has expired') && (
                    <Link to="/" onClick={clearAuthSession}>
                      <span>Sign in again to retry translation</span>
                    </Link>
                  )}
                  {translationError && (
                    <a
                      href="#"
                      onClick={(e) => {
                        e.preventDefault()
                        onLanguageSelect(language)
                      }}
                    >
                      <span>Retry translation</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* User Role */}
            <div className="user-profile">
              <a href="#" onClick={(e) => e.preventDefault()}>
                <span className="icons"><PiUserSwitchFill /></span>
                <div className="user-info"><span>{displayName}</span></div>
              </a>
              <div className="user-dropdown">
                <div className="items">
                  {roleSwitching && (
                    <a href="#" onClick={(e) => e.preventDefault()}><span>Switching role...</span></a>
                  )}

                  {roleSwitchError && (
                    <a href="#" onClick={(e) => e.preventDefault()}><span>{roleSwitchError}</span></a>
                  )}

                  {rolesLoading && (
                    <a href="#" onClick={(e) => e.preventDefault()}><span>Loading...</span></a>
                  )}

                  {!rolesLoading && rolesError && (
                    <a href="#" onClick={(e) => e.preventDefault()}><span>{rolesError}</span></a>
                  )}

                  {!rolesLoading && !rolesError && roles.length === 0 && (
                    <a href="#" onClick={(e) => e.preventDefault()}><span>No roles found</span></a>
                  )}

                  {!rolesLoading && !rolesError && roles.map((role) => (
                    <a
                      key={role.role_id}
                      href="#"
                      title={role.description}
                      className={String(role.role_id) === String(selectedRoleId) ? 'active' : ''}
                      aria-disabled={roleSwitching}
                      onClick={(e) => handleRoleSelect(e, role)}
                    >
                      <FaRegUserCircle />
                      <span>{getRoleDisplayName(role.role_name)}</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* Notification */}

{/* Notification */}
<div
  className="notification"
  onMouseLeave={() => setNotificationsOpen(false)}
>
  <button
    type="button"
    aria-label={`Notifications, ${unreadCount} unread`}
    aria-expanded={notificationsOpen}
    aria-controls="notification-panel"
    onClick={() => setNotificationsOpen((open) => !open)}
  >
    <img src="images/icons/bell-icon.svg" alt="Notifications" />

    {unreadCount > 0 && (
      <span className="notificationBadge">
        {unreadCount > 99 ? '99+' : unreadCount}
      </span>
    )}
  </button>

  {notificationsOpen && (
    <section
      className="notificationPanel"
      id="notification-panel"
      aria-label="Recent notifications"
    >
      <div className="notificationPanelHeader">
  <strong>Notifications</strong>

  <div className="notificationHeaderControls">
    <span className="notificationAutoRefresh">
      Auto-updates every 5 min
    </span>

    <button
      type="button"
      className="notificationSoundButton"
      onClick={() => setSoundEnabled((enabled) => !enabled)}
      title={soundEnabled ? 'Mute safety alerts' : 'Enable safety alerts'}
      aria-label={
        soundEnabled
          ? 'Mute safety alerts'
          : 'Enable safety alerts'
      }
    >
      {soundEnabled ? '🔊' : '🔇'}
    </button>
  </div>
</div>
      {notificationsLoading ? (
        <p className="notificationMessage">
          Loading notifications...
        </p>
      ) : (
        <>
          {notificationsError && (
            <p className="notificationError" role="alert">
              {notificationsError}
            </p>
          )}

          {notifications.length === 0 && !notificationsError ? (
            <p className="notificationMessage">
              You have no notifications.
            </p>
          ) : (
            <ul className="notificationList">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    className={`notificationItem ${
                      notification.is_read ? '' : 'unread'
                    }`}
                    onClick={() => handleNotificationRead(notification)}
                    disabled={
                      readingNotificationId === notification.id
                    }
                  >
                    <span className="notificationItemTitle">
                      {notification.title}
                    </span>

                    <span className="notificationItemText">
                      {notification.message}
                    </span>

                    {!notification.is_read && (
                      <span className="notificationUnreadLabel">
                        Unread
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )}
</div>

     {/* User */}
            <div className="user-profile">
              <a href="#" onClick={(e) => e.preventDefault()}>
                <div className="user-info"><span>{displayName}</span></div>
                <div className="userIcon">{getInitials(displayName)}</div>
              </a>
              <div className="user-dropdown">
                <div className="items">
                  <Link to="/profile">
                    <img src="images/icons/edit-icon.svg" alt="edit icon" /> <span>Edit Profile</span>
                  </Link>
                  <Link
                    to="/"
                    onClick={handleLogout}
                  >
                    <img src="images/icons/logout-icon.svg" alt="logout icon" />
                    <span>Logout</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>
    </>
  )
}