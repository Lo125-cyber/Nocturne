
function NovelCard({ novel, onSelect, favorite, onFavorite }) {
  return (
    <article className="novel-card">
      <div
        className="novel-cover"
        onClick={() => onSelect(novel)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSelect(novel);
        }}
      >
        <img src={novel.cover} alt={novel.title} loading="lazy" />

        <span className="novel-status">{novel.status}</span>

        <button
          className={`favorite-btn ${favorite ? "active" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            onFavorite(novel.id);
          }}
          aria-label="Yêu thích"
        >
          {favorite ? "♥" : "♡"}
        </button>

        <div className="cover-overlay">
          <span>KHÁM PHÁ TRUYỆN</span>
        </div>
      </div>

      <div className="novel-info">
        <span className="novel-category">{novel.category}</span>

        <h3 onClick={() => onSelect(novel)}>
          {novel.title}
        </h3>

        <p className="novel-author">{novel.author}</p>

        <div className="novel-meta">
          <span>★ {novel.rating}</span>
          <span>{novel.chapters.toLocaleString("vi-VN")} chương</span>
        </div>
      </div>
    </article>
  );
}

export default NovelCard;
