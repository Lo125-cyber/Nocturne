
import { useState } from "react";

function Header({ search, setSearch }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="header">
      <a href="#" className="brand">
        <span className="brand-symbol">✦</span>
        <span>NOCTURNE</span>
      </a>

      <button
        className="mobile-menu"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Mở menu"
      >
        ☰
      </button>

      <nav className={`nav ${menuOpen ? "nav-open" : ""}`}>
        <a href="#home" onClick={() => setMenuOpen(false)}>
          Trang chủ
        </a>
        <a href="#featured" onClick={() => setMenuOpen(false)}>
          Nổi bật
        </a>
        <a href="#novels" onClick={() => setMenuOpen(false)}>
          Thư viện
        </a>
        <a href="#categories" onClick={() => setMenuOpen(false)}>
          Thể loại
        </a>
      </nav>

      <div className="header-search">
        <span>⌕</span>
        <input
          type="text"
          placeholder="Tìm kiếm tiểu thuyết..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
    </header>
  );
}

export default Header;
