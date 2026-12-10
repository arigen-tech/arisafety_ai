
import React from 'react'

import {
  FaFolderOpen,
  FaClock,
  FaExclamationTriangle,
  FaCheckCircle,
  FaShieldAlt,
  FaChartLine,
  FaChartPie,
  FaSyncAlt,
  FaArrowUp
} from 'react-icons/fa'

export const DashboardCards = () => {
  return (
    <div className="grid dashboardCard mb-30">

      {/* Total Observations */}
      <a href="#" onClick={(e) => e.preventDefault()}>
        <div className="card">
          <div className="cardFlex">
            <div className="icon">
              <FaFolderOpen style={{ width: 72, height: 72, color: '#3976d2' }} />
            </div>

            <div className="info">
              <h3>
                21
                <span>
                  <FaArrowUp style={{ width: 15, height: 15 }} />
                  <span>+3%</span>
                </span>
              </h3>
              <p>Updated today</p>
            </div>
          </div>

          <div className="title">
            <h4>Total Observations</h4>
          </div>
        </div>
      </a>

      {/* Open Observations */}
      <a href="#" onClick={(e) => e.preventDefault()}>
        <div className="card">
          <div className="cardFlex">
            <div className="icon">
              <FaClock style={{ width: 72, height: 72, color: '#e9a23b' }} />
            </div>

            <div className="info">
              <h3>3</h3>
              <p><span>+1</span> (this week)</p>
            </div>
          </div>

          <div className="title">
            <h4>Open Observations</h4>
          </div>
        </div>
      </a>

      {/* High Risk Observations */}
      <a href="#" onClick={(e) => e.preventDefault()}>
        <div className="card">
          <div className="cardFlex">
            <div className="icon">
              <FaExclamationTriangle
                style={{ width: 72, height: 72, color: '#e34b4b' }}
              />
            </div>

            <div className="info">
              <h3>14</h3>
              <p><span className="red-text">-2%</span> (priority down)</p>
            </div>
          </div>

          <div className="title">
            <h4>High-Risk Observations</h4>
          </div>
        </div>
      </a>

      {/* Closed Observations */}
      <a href="#" onClick={(e) => e.preventDefault()}>
        <div className="card">
          <div className="cardFlex">
            <div className="icon">
              <FaCheckCircle
                style={{ width: 72, height: 72, color: '#269e70' }}
              />
            </div>

            <div className="info">
              <h3>25</h3>
              <p><span>+5%</span> (closed faster)</p>
            </div>
          </div>

          <div className="title">
            <h4>Closed Observations</h4>
          </div>
        </div>
      </a>

      {/* PPE Compliance */}
      <a href="#" onClick={(e) => e.preventDefault()}>
        <div className="card">
          <div className="cardFlex">
            <div className="icon">
              <FaShieldAlt
                style={{ width: 72, height: 72, color: '#2389b8' }}
              />
            </div>

            <div className="info">
              <h3>12</h3>
              <p>
                <span>
                  <FaCheckCircle style={{ width: 14, height: 14 }} />
                </span>
                Verified
              </p>
            </div>
          </div>

          <div className="title">
            <h4>PPE Compliance</h4>
          </div>
        </div>
      </a>

      {/* Plant Wise Trends */}
      <a href="#" onClick={(e) => e.preventDefault()}>
        <div className="card">
          <div className="cardFlex">
            <div className="icon">
              <FaChartLine
                style={{ width: 72, height: 72, color: '#8064c8' }}
              />
            </div>

            <div className="info">
              <h3>10</h3>
              <p>Overall Trend: Improving</p>
            </div>
          </div>

          <div className="title">
            <h4>Plant-Wise Safety Trends</h4>
          </div>
        </div>
      </a>

      {/* Risk Distribution */}
      <a href="#" onClick={(e) => e.preventDefault()}>
        <div className="card">
          <div className="cardFlex">
            <div className="icon">
              <FaChartPie
                style={{ width: 72, height: 72, color: '#e18b36' }}
              />
            </div>

            <div className="info">
              <h3>18</h3>
              <p>Risk Score: Moderate</p>
            </div>
          </div>

          <div className="title">
            <h4>Risk Distribution</h4>
          </div>
        </div>
      </a>

      {/* Recurring Issues */}
      <a href="#" onClick={(e) => e.preventDefault()}>
        <div className="card">
          <div className="cardFlex">
            <div className="icon">
              <FaSyncAlt
                style={{ width: 72, height: 72, color: '#64748b' }}
              />
            </div>

            <div className="info">
              <h3>5</h3>
              <p>Common Issue: Spec Name</p>
            </div>
          </div>

          <div className="title">
            <h4>Recurring Issues</h4>
          </div>
        </div>
      </a>

    </div>
  )
}

export default DashboardCards
