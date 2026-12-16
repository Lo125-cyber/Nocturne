
import { useMemo, useState, useRef, useEffect } from "react";

import Header from "./components/Header";
import NovelCard from "./components/NovelCard";
import Reader from "./pages/Reader";
import { novels, categories } from "./data/novels";

import "./App.css";

function App() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("Tất cả");
  const [favorites, setFavorites] = useState([]);
  const [selectedNovel, setSelectedNovel] = useState(null);
  const [readingNovel, setReadingNovel] = useState(null);
  const libraryScroll = useRef(0);
  const wasReading = useRef(false);

  useEffect(() => {
    if (readingNovel) {
      wasReading.current = true;
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (wasReading.current) {
      wasReading.current = false;
      window.scrollTo({ top: libraryScroll.current, behavior: "instant" });
    }
  }, [readingNovel]);

  const openReader = (novel) => {
    libraryScroll.current = window.scrollY;
    setSelectedNovel(null);
    setReadingNovel(novel);
  };

  // Truyện nổi bật
  const featuredNovel = novels.find((novel) => novel.featured);

  // Lọc truyện theo từ khóa và thể loại
  const filteredNovels = useMemo(() => {
    return novels.filter((novel) => {
      const keyword = search.toLowerCase().trim();

      const matchSearch =
        novel.title.toLowerCase().includes(keyword) ||
        novel.author.toLowerCase().includes(keyword);

      const matchCategory =
        activeCategory === "Tất cả" ||
        novel.category === activeCategory;

      return matchSearch && matchCategory;
    });
  }, [search, activeCategory]);

  // Thêm hoặc xóa truyện yêu thích
  const toggleFavorite = (id) => {
    setFavorites((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  // Chọn truyện
  const handleSelectNovel = (novel) => {
    setSelectedNovel(novel);
  };

  if (readingNovel) {
    return <Reader key={readingNovel.id} novel={readingNovel} onExit={() => setReadingNovel(null)} />;
  }

  return (
    <div className="nocturne">
      <Header search={search} setSearch={setSearch} />

      <main>
        {/* HERO SECTION */}
        <section className="hero-section" id="home">
          <div className="hero-background" />

          <div className="hero-content">
            <div className="hero-label">
              <span className="gold-line" />
              THE WORLD OF IMMORTAL CULTIVATION
            </div>

            <h1>
              BƯỚC VÀO
              <br />
              <span>VẠN GIỚI</span>
            </h1>

            <p>
              Mỗi câu chuyện là một thế giới.
              <br />
              Mỗi hành trình là một truyền kỳ.
              <br />
              Hãy tìm con đường trường sinh của riêng bạn.
            </p>

            <div className="hero-actions">
              <a href="#novels" className="btn-primary">
                KHÁM PHÁ THƯ VIỆN <span>↗</span>
              </a>

              <a href="#featured" className="btn-secondary">
                TRUYỆN NỔI BẬT
              </a>
            </div>

            <div className="hero-decoration">
              <span>✧</span>
              <span>天 道 酬 勤</span>
              <span>✧</span>
            </div>
          </div>

          <div className="hero-bottom">
            <span>NOCTURNE ARCHIVES</span>
            <span>EST. IN THE IMMORTAL REALM</span>
          </div>
        </section>

        {/* FEATURED NOVEL */}
        {featuredNovel && (
          <section className="featured-section" id="featured">
            <div className="section-heading">
              <div>
                <span className="section-subtitle">EDITOR'S CHOICE</span>
                <h2>Truyền kỳ nổi bật</h2>
              </div>

              <span className="heading-decoration">✦</span>
            </div>

            <div className="featured-card">
              <div className="featured-image">
                <img
                  src={featuredNovel.cover}
                  alt={featuredNovel.title}
                />
                <div className="featured-image-overlay" />
              </div>

              <div className="featured-content">
                <span className="featured-tag">
                  ✦ TÁC PHẨM NỔI BẬT
                </span>

                <h3>{featuredNovel.title}</h3>

                <p className="featured-author">
                  Tác giả: {featuredNovel.author}
                </p>

                <p className="featured-description">
                  {featuredNovel.description}
                </p>

                <div className="featured-stats">
                  <span>★ {featuredNovel.rating}/10</span>
                  <span>{featuredNovel.chapters.toLocaleString("vi-VN")} chương</span>
                  <span>{featuredNovel.status}</span>
                </div>

                <button
                  className="btn-primary"
                  onClick={() => handleSelectNovel(featuredNovel)}
                >
                  KHÁM PHÁ TÁC PHẨM <span>↗</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* NOVEL LIBRARY */}
        <section className="novels-section" id="novels">
          <div className="section-heading">
            <div>
              <span className="section-subtitle">THE IMMORTAL LIBRARY</span>
              <h2>Thư viện tiểu thuyết</h2>
              <p className="section-description">
                Khám phá những hành trình vượt qua thiên mệnh.
              </p>
            </div>

            <span className="library-count">
              {filteredNovels.length} TÁC PHẨM
            </span>
          </div>

          {/* CATEGORY FILTER */}
          <div className="category-list" id="categories">
            {categories.map((category) => (
              <button
                key={category}
                className={
                  activeCategory === category
                    ? "category-btn active"
                    : "category-btn"
                }
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          {/* NOVEL LIST */}
          {filteredNovels.length > 0 ? (
            <div className="novel-grid">
              {filteredNovels.map((novel) => (
                <NovelCard
                  key={novel.id}
                  novel={novel}
                  onSelect={handleSelectNovel}
                  favorite={favorites.includes(novel.id)}
                  onFavorite={toggleFavorite}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span>✧</span>
              <h3>Không tìm thấy truyền kỳ</h3>
              <p>Hãy thử tìm kiếm bằng tên truyện hoặc tác giả khác.</p>
            </div>
          )}
        </section>

        {/* FOOTER */}
        <footer className="footer">
          <div className="footer-brand">
            <span>✦ NOCTURNE</span>
            <p>Where every story becomes a legend.</p>
          </div>

          <p className="footer-copyright">
            © 2026 NOCTURNE. ALL RIGHTS RESERVED.
          </p>
        </footer>
      </main>

      {/* NOVEL PREVIEW MODAL */}
      {selectedNovel && (
        <div
          className="novel-modal"
          onClick={() => setSelectedNovel(null)}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setSelectedNovel(null)}
              aria-label="Đóng"
            >
              ×
            </button>

            <img
              src={selectedNovel.cover}
              alt={selectedNovel.title}
            />

            <div className="modal-info">
              <span className="section-subtitle">
                {selectedNovel.category}
              </span>

              <h2>{selectedNovel.title}</h2>
              <p>Tác giả: {selectedNovel.author}</p>

              <p>{selectedNovel.description}</p>

              <div className="featured-stats">
                <span>★ {selectedNovel.rating}</span>
                <span>{selectedNovel.chapters.toLocaleString("vi-VN")} chương</span>
              </div>

              <button
                className="btn-primary"
                onClick={() => openReader(selectedNovel)}
              >
                BƯỚC VÀO THẾ GIỚI NÀY ↗
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
