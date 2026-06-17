import { useNavigate } from 'react-router-dom';

const statCards = [
  { title: 'Offline work', value: '27', label: 'hospital patients', tone: 'rose', change: '-6% avg' },
  { title: 'Online work', value: '9', label: 'consultations', tone: 'mint', change: '+12% avg' },
  { title: 'Laboratory work', value: '19', label: 'lab analysis', tone: 'blue', change: '+0% avg' },
];

const calendarItems = [
  ['2:00 pm', 'Meeting with chief physician'],
  ['2:30 pm', 'Consultation with Mr. White'],
  ['3:00 pm', 'Consultation with Mrs. Maisy'],
  ['3:50 pm', 'Examination with Mrs. Lee'],
];

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <main className="medcare-stage">
      <section className="medcare-shell">
        <aside className="medcare-sidebar" aria-label="ClinicQ">
          <div className="sidebar-brand">Clinic<br />Q</div>
          <button className="side-icon active" type="button" aria-label="Home" />
          <button className="side-icon chart" type="button" aria-label="Analytics" />
          <button className="side-icon send" type="button" aria-label="Queue" />
          <button className="side-icon calendar" type="button" aria-label="Calendar" />
          <button className="side-icon grid" type="button" aria-label="Apps" />
          <button className="side-icon info" type="button" aria-label="Info" />
          <button className="side-icon logout" type="button" aria-label="Exit" />
        </aside>

        <div className="dashboard-main">
          <div className="dashboard-toolbar">
            <div className="search-pill">Search for patients, events, tokens...</div>
            <button className="toolbar-icon notify" type="button" aria-label="Notifications" />
            <button className="toolbar-icon settings" type="button" aria-label="Settings" />
          </div>

          <section className="welcome-card">
            <div className="date-chip">Apr 13, 2026 | 2:12 pm</div>
            <h1>Good Day, ClinicQ Team!</h1>
            <p>Have a calm, fast, beautifully coordinated clinic day.</p>
            <button className="primary-action" type="button" onClick={() => navigate('/login')}>
              Operate system
            </button>
            <div className="doctor-illustration" aria-hidden="true">
              <div className="doc-head" />
              <div className="doc-hair" />
              <div className="doc-body" />
              <div className="doc-coat" />
              <div className="steth" />
            </div>
            <div className="med-float pill-one" />
            <div className="med-float pill-two" />
            <div className="med-float cross-one" />
            <div className="med-float cup-one" />
          </section>

          <section className="landing-stat-row">
            {statCards.map((card) => (
              <article className="landing-stat-card" key={card.title}>
                <div className="card-menu">...</div>
                <span>{card.title}</span>
                <div className={`spark-box ${card.tone}`} />
                <strong>{card.value}</strong>
                <p>{card.label}</p>
                <small>{card.change}</small>
              </article>
            ))}
          </section>

          <section className="dashboard-lower-grid">
            <article className="scheduled-card">
              <div className="panel-head">
                <span>My scheduled events</span>
                <button type="button">Today</button>
              </div>
              <div className="donut-wrap">
                <div className="donut-meter"><strong>95%</strong><span>business</span></div>
                <div className="donut-stats">
                  <strong>25</strong><span>Consultations</span>
                  <strong>10</strong><span>Laboratory analyzes</span>
                  <strong>3</strong><span>Meetings</span>
                </div>
              </div>
            </article>

            <article className="plans-card">
              <div className="panel-head">
                <span>My plans done</span>
                <button type="button">Today</button>
              </div>
              {[
                ['Consultations', '64%', 'violet'],
                ['Analysis', '50%', 'salmon'],
                ['Meetings', '33%', 'pink'],
              ].map(([name, percent, tone]) => (
                <div className="plan-row" key={name}>
                  <div><span>{name}</span><b>{percent}</b></div>
                  <i className={tone} style={{ width: percent }} />
                </div>
              ))}
              <button className="add-plan" type="button" onClick={() => navigate('/login')}>Add plan +</button>
            </article>
          </section>
        </div>

        <aside className="dashboard-right">
          <article className="profile-card">
            <div className="blue-card-head">My profile</div>
            <div className="profile-body">
              <div className="avatar-doctor" />
              <div>
                <h2>Dr. Sharma Clinic</h2>
                <p>Care operations</p>
                <span>Bandra West, Mumbai</span>
              </div>
            </div>
            <div className="profile-stats">
              <div><span>Queue</span><strong>Live</strong></div>
              <div><span>Flow</span><strong>Synced</strong></div>
              <div><span>Hours</span><strong>9am - 5pm</strong></div>
            </div>
          </article>

          <article className="calendar-card">
            <div className="blue-card-head calendar-head">
              <span>My calendar</span>
              <button type="button">April</button>
            </div>
            <div className="date-row">
              {['Sun 12', 'Mon 13', 'Tue 14', 'Wed 15', 'Thu 16', 'Fri 17', 'Sat 18'].map((day, index) => (
                <div className={index === 1 ? 'active' : ''} key={day}>
                  <span>{day.split(' ')[0]}</span>
                  <strong>{day.split(' ')[1]}</strong>
                </div>
              ))}
            </div>
            <div className="agenda">
              <h3>April, 13</h3>
              {calendarItems.map(([time, title], index) => (
                <div className="agenda-row" key={title}>
                  <span>{time}</span>
                  <i className={`dot-${index}`} />
                  <p>{title}</p>
                </div>
              ))}
            </div>
          </article>
        </aside>
      </section>
    </main>
  );
}
