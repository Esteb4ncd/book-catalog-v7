import React, { useState, useEffect } from "react";

export default function BookDetails({ book, onClose }) {
  const [similarBooks, setSimilarBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchSimilarBooks = async () => {
      if (!book) return;
      
      setLoading(true);
      setError(null);
      
      // Build a broader set of queries using title, authors, and publisher keywords
      const normalize = (s) => (s || '').toString().toLowerCase();
      const stopWords = new Set(["the","and","of","for","to","in","a","an","on","with","by","from","at","as","is","are","be","or","your","guide","edition","vol","volume","new","revised","updated"]);

      const title = normalize(book.title);
      const authors = normalize(book.authors);
      const publisher = normalize(book.publisher);

      const titlePhrase = title.split(' ').slice(0, 4).join(' ').trim();
      const authorPhrase = authors.split(',')[0]?.trim() || authors.split(' ').slice(0, 2).join(' ').trim();
      const publisherPhrase = publisher.split(' ').slice(0, 3).join(' ').trim();

      const keywordSet = new Set(
        [...title.split(/\s+/), ...authors.split(/\s+/), ...publisher.split(/\s+/)]
          .map(w => w.replace(/[^a-z0-9]/g, ''))
          .filter(w => w && w.length >= 3 && !stopWords.has(w))
      );

      const keywordQueries = Array.from(keywordSet).slice(0, 6); // cap to avoid too many requests

      const queries = [titlePhrase, authorPhrase, publisherPhrase, ...keywordQueries]
        .filter(q => q && q.length > 0);

      // Ensure we always have at least a generic fallback
      if (queries.length === 0) {
        queries.push('javascript');
      }

      // Fetch in parallel and merge results
      try {
        const responses = await Promise.allSettled(
          queries.map(q => fetch(`https://api.itbook.store/1.0/search/${encodeURIComponent(q)}`))
        );

        const jsons = await Promise.all(
          responses.map(async (res, idx) => {
            if (res.status !== 'fulfilled') return null;
            const r = res.value;
            if (!r.ok) return null;
            try {
              const data = await r.json();
              return Array.isArray(data?.books) ? data.books : null;
            } catch (_) {
              return null;
            }
          })
        );

        const merged = (jsons.flat().filter(Boolean));
        const uniqueByIsbn = new Map();
        for (const b of merged) {
          if (!b || b.isbn13 === book.isbn13) continue;
          if (!uniqueByIsbn.has(b.isbn13)) uniqueByIsbn.set(b.isbn13, b);
        }

        const result = Array.from(uniqueByIsbn.values()).slice(0, 8);
        if (result.length === 0) {
          setSimilarBooks([]);
          setError('No similar books found');
        } else {
          setSimilarBooks(result);
          setError(null);
        }
      } catch (err) {
        console.error('Error fetching similar books:', err);
        setError('Could not load similar books');
      } finally {
        setLoading(false);
      }
    };

    fetchSimilarBooks();
  }, [book]);

  if (!book) return null;

  return (
    <div className="book-details-container">
      <div className="book-details-header">
        <h2>Book Details</h2>
        <button onClick={onClose} className="close-details-button">× Close</button>
      </div>
      
      <div className="book-details-content">
        <div className="book-details-main">
          <div className="book-details-image">
            <img src={book.image || "https://via.placeholder.com/300"} alt={book.title} />
          </div>
          
          <div className="book-details-info">
            <h1>{book.title}</h1>
            {book.subtitle && <h3 className="book-subtitle">{book.subtitle}</h3>}
            
            <div className="book-details-grid">
              <div className="detail-item">
                <span className="detail-label">Author(s):</span>
                <span className="detail-value">{book.authors || 'Unknown'}</span>
              </div>
              
              <div className="detail-item">
                <span className="detail-label">Publisher:</span>
                <span className="detail-value">{book.publisher || 'Unknown'}</span>
              </div>
              
              <div className="detail-item">
                <span className="detail-label">Publication Year:</span>
                <span className="detail-value">{book.year || 'Unknown'}</span>
              </div>
              
              <div className="detail-item">
                <span className="detail-label">Pages:</span>
                <span className="detail-value">{book.pages || 'Unknown'}</span>
              </div>
              
              <div className="detail-item">
                <span className="detail-label">Language:</span>
                <span className="detail-value">{book.language || 'Unknown'}</span>
              </div>
              
              <div className="detail-item">
                <span className="detail-label">ISBN-13:</span>
                <span className="detail-value">{book.isbn13 || 'N/A'}</span>
              </div>
              
              <div className="detail-item">
                <span className="detail-label">Price:</span>
                <span className="detail-value">{book.price || 'N/A'}</span>
              </div>
              
              {book.url && (
                <div className="detail-item">
                  <span className="detail-label">External Link:</span>
                  <a href={book.url} target="_blank" rel="noopener noreferrer" className="detail-link">
                    View on IT Book Store
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="similar-books-section">
          <h3>Similar Books</h3>
          {loading ? (
            <p className="loading-message">Loading similar books...</p>
          ) : error ? (
            <p className="error-message">{error}</p>
          ) : similarBooks.length === 0 ? (
            <p className="no-results">No similar books found.</p>
          ) : (
            <div className="similar-books-grid">
              {similarBooks.map((similarBook) => (
                <div key={similarBook.isbn13} className="similar-book-card">
                  <img 
                    src={similarBook.image || "https://via.placeholder.com/150"} 
                    alt={similarBook.title}
                    onError={(e) => {
                      e.target.src = "https://via.placeholder.com/150";
                    }}
                  />
                  <h4>{similarBook.title}</h4>
                  <p className="similar-book-price">{similarBook.price}</p>
                  {similarBook.url && (
                    <a 
                      href={similarBook.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="similar-book-link"
                    >
                      View Details
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

