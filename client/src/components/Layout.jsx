import { useState } from "react";
import { NavLink } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard" },
  { to: "/clusters", label: "Clusters" },
  { to: "/repeats", label: "Repeat Tracker" },
  { to: "/actions", label: "Action Log" },
];

export default function Layout({ user, onLogout, children }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white text-gray-900 flex flex-col md:flex-row">
      <aside className="w-full md:w-60 shrink-0 border-b md:border-b-0 md:border-r border-gray-200 bg-white flex flex-col justify-between">
        <div>
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
            <div>
              <p className="text-base font-semibold text-gray-900">FixTrace</p>
              <p className="text-sm text-gray-500">Root-Cause Ops</p>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="md:hidden px-2.5 py-1 text-sm border border-gray-200 rounded text-gray-700"
            >
              {menuOpen ? "Close" : "Menu"}
            </button>
          </div>

          <nav className={`${menuOpen ? "block" : "hidden"} md:block p-3 space-y-1`}>
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2 rounded text-sm font-medium ${
                    isActive
                      ? "bg-blue-50 text-blue-600 border border-blue-200"
                      : "text-gray-700 hover:bg-gray-50"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className={`${menuOpen ? "block" : "hidden"} md:block p-4 border-t border-gray-200`}>
          <p className="text-sm font-medium text-gray-900">{user?.name || "Officer"}</p>
          <p className="text-sm text-gray-500 mb-3">{user?.username || "officer"}</p>
          <button
            type="button"
            onClick={onLogout}
            className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded text-gray-700 hover:bg-gray-50"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-10 max-w-6xl w-full mx-auto">{children}</main>
    </div>
  );
}
