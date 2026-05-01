import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const NavItem = ({ to, icon, label }) => (
  <NavLink to={to} style={({ isActive }) => ({
    display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
    borderRadius: 8, fontSize: 13, fontWeight: 500, transition: '0.15s ease',
    color: isActive ? 'var(--teal)' : 'var(--gray-dk)',
    background: isActive ? 'var(--teal-lt)' : 'transparent',
    textDecoration: 'none',
  })}>
    <span style={{ fontSize: 16 }}>{icon}</span>
    {label}
  </NavLink>
);

const Layout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };
  const initials = user?.name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'U';

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--surface)' }}>
      {/* Sidebar */}
      <aside style={{
        width: collapsed ? 64 : 220, minHeight: '100vh', background: 'var(--white)',
        borderRight: '1px solid var(--border)', padding: '1.5rem 1rem',
        display: 'flex', flexDirection: 'column', transition: '0.2s ease', flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
          {!collapsed && (
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 16, color: 'var(--navy)', letterSpacing: '-0.02em' }}>
                Medblocks
              </div>
              <div style={{ fontSize: 10, color: 'var(--gray-md)', letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: 1 }}>
                Device Checker
              </div>
            </div>
          )}
          <button onClick={() => setCollapsed(!collapsed)} style={{
            background: 'transparent', border: 'none', color: 'var(--gray-md)', fontSize: 18, cursor: 'pointer', padding: 4,
          }}>{collapsed ? '→' : '←'}</button>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
          {!collapsed ? (
            <>
              <NavItem to="/dashboard" icon="◉" label="Dashboard" />
              <NavItem to="/check" icon="⊕" label="Run Check" />
              <NavItem to="/history" icon="◷" label="My History" />
              {['hr', 'admin'].includes(user?.role) && <NavItem to="/hr" icon="◈" label="HR Portal" />}
            </>
          ) : (
            <>
              {['/dashboard', '/check', '/history'].map((path, i) => (
                <NavLink key={path} to={path} style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  padding: '10px', borderRadius: 8, transition: '0.15s',
                  color: isActive ? 'var(--teal)' : 'var(--gray-dk)',
                  background: isActive ? 'var(--teal-lt)' : 'transparent',
                })}>
                  {['◉', '⊕', '◷'][i]}
                </NavLink>
              ))}
            </>
          )}
        </nav>

        {/* User */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 34, height: 34, borderRadius: '50%', background: 'var(--navy)', color: 'var(--white)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, flexShrink: 0,
          }}>{initials}</div>
          {!collapsed && (
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--navy)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.name}</div>
              <button onClick={handleLogout} style={{ background: 'none', border: 'none', fontSize: 11, color: 'var(--gray-md)', cursor: 'pointer', padding: 0 }}>Sign out</button>
            </div>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, padding: '2rem', overflow: 'auto' }}>
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
