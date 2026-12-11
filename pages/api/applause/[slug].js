let tableInitPromise = null;

function isDatabaseConfigured() {
  return Boolean(process.env.POSTGRES_URL);
}

async function getDb() {
  const { sql } = await import('@vercel/postgres');
  return sql;
}

// Initialize database table once per warm serverless instance
function ensureTableInitialized(sql) {
  if (!tableInitPromise) {
    tableInitPromise = (async () => {
      try {
        await sql`
          CREATE TABLE IF NOT EXISTS applause (
            id SERIAL PRIMARY KEY,
            post_slug VARCHAR(255) NOT NULL,
            count INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
        `;

        await sql`
          CREATE UNIQUE INDEX IF NOT EXISTS applause_post_slug_idx ON applause (post_slug);
        `;
      } catch (initError) {
        tableInitPromise = null;
        console.error('Database initialization error:', initError);
      }
    })();
  }
  return tableInitPromise;
}

export default async function handler(req, res) {
  const { slug } = req.query;

  if (!slug) {
    return res.status(400).json({ error: 'Post slug is required' });
  }

  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isDatabaseConfigured()) {
    if (req.method === 'GET') {
      res.setHeader(
        'Cache-Control',
        'public, s-maxage=60, stale-while-revalidate=300'
      );
      return res.status(200).json({ count: 0, slug });
    }
    return res.status(200).json({ count: 0, slug, action: req.body?.action });
  }

  try {
    const sql = await getDb();
    await ensureTableInitialized(sql);

    if (req.method === 'GET') {
      const result = await sql`
        SELECT count FROM applause WHERE post_slug = ${slug}
      `;

      const count = result.rows.length > 0 ? result.rows[0].count : 0;
      res.setHeader(
        'Cache-Control',
        'public, s-maxage=60, stale-while-revalidate=300'
      );
      return res.status(200).json({ count, slug });
    }

    const { action } = req.body;

    if (!action || !['add', 'remove'].includes(action)) {
      return res.status(400).json({ error: 'Invalid action. Use "add" or "remove"' });
    }

    const existing = await sql`
      SELECT count FROM applause WHERE post_slug = ${slug}
    `;

    let newCount;

    if (existing.rows.length === 0) {
      if (action === 'add') {
        await sql`
          INSERT INTO applause (post_slug, count) VALUES (${slug}, 1)
        `;
        newCount = 1;
      } else {
        newCount = 0;
      }
    } else {
      const currentCount = existing.rows[0].count;
      if (action === 'add') {
        newCount = currentCount + 1;
      } else {
        newCount = Math.max(0, currentCount - 1);
      }

      await sql`
        UPDATE applause
        SET count = ${newCount}, updated_at = CURRENT_TIMESTAMP
        WHERE post_slug = ${slug}
      `;
    }

    return res.status(200).json({ count: newCount, slug, action });
  } catch (error) {
    console.error('Applause API error:', error);
    return res.status(200).json({ count: 0, slug });
  }
}
