/**
 * "Share card": draws a 1200×630 PNG of what's on screen, previews it, and offers a download and
 * a post-to-X link. Everything happens in the browser.
 */
import { useState } from 'react';
import { cardFileName, tweetUrl, type CardModel } from '../share/card.ts';
import { renderCard } from '../share/draw.ts';

export function ShareCard({ model, text }: { model: CardModel; text: string }) {
  const [png, setPng] = useState<string | null>(null);
  const [error, setError] = useState(false);

  async function open() {
    setError(false);
    try {
      setPng(await renderCard(model));
    } catch {
      setError(true);
    }
  }

  return (
    <>
      <button type="button" className="small" onClick={() => void open()}>
        Share card
      </button>
      <a className="small-link" href={tweetUrl(text, model.url)} target="_blank" rel="noreferrer">
        Post to X
      </a>
      {error && <span className="wallet-error">This browser couldn&apos;t draw the card.</span>}
      {png && (
        <div className="share-modal" role="dialog" aria-modal="true" aria-label="Share card" onClick={() => setPng(null)}>
          <div className="share-box" onClick={(e) => e.stopPropagation()}>
            <img src={png} alt={`Share card: ${model.title}, ${model.stats.map((s) => `${s.label} ${s.value}`).join(', ')}`} width={1200} height={630} />
            <div className="actions">
              <a className="button primary" href={png} download={cardFileName(model.symbol, Date.now())}>
                Download PNG
              </a>
              <a className="small-link" href={tweetUrl(text, model.url)} target="_blank" rel="noreferrer">
                Post to X
              </a>
              <button type="button" className="small" onClick={() => setPng(null)}>
                Close
              </button>
            </div>
            <p className="note">X shows the link; attach the PNG to the post to show the card.</p>
          </div>
        </div>
      )}
    </>
  );
}
