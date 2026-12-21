export function Brand({ compact = false, onClick }: { compact?: boolean; onClick?: () => void }) {
  const content = (
    <>
      <span className="brand__seal" aria-hidden="true">
        <span>日</span>
      </span>
      <span className="brand__text">
        <span className="brand__name">Nihongo Quest</span>
        {!compact && <span className="brand__jp" lang="ja">日本語クエスト</span>}
      </span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className={`brand brand--button ${compact ? 'brand--compact' : ''}`} onClick={onClick} aria-label="Nihongo Quest — go to Learn">
        {content}
      </button>
    );
  }
  return <div className={`brand ${compact ? 'brand--compact' : ''}`}>{content}</div>;
}
