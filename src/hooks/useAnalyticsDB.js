'use client'
import { useEffect, useRef, useState, useCallback } from 'react'

/**
 * useAnalyticsDB
 * Initialises an in-browser DuckDB-WASM instance, loads raw asset data,
 * and exposes pre-computed result sets via SQL queries.
 *
 * @param {Array} rawData  - The array of asset objects from /api/images/all
 */
export function useAnalyticsDB(rawData) {
    const dbRef   = useRef(null)  // AsyncDuckDB instance
    const connRef = useRef(null)  // open connection

    const [ready,         setReady]         = useState(false)
    const [initialising,  setInitialising]  = useState(false)
    const [error,         setError]         = useState(null)

    // ── Pre-computed result sets ─────────────────────────────────────────────
    const [topFiles,       setTopFiles]       = useState([])
    const [allFiles,       setAllFiles]       = useState([])
    const [typeBreakdown,  setTypeBreakdown]  = useState([])
    const [insights,       setInsights]       = useState(null)

    // ── 1. Init DuckDB-WASM once ─────────────────────────────────────────────
    useEffect(() => {
        // Guard: DuckDB-WASM is browser-only, never run in SSR
        if (typeof window === 'undefined') return
        if (dbRef.current || initialising) return
        setInitialising(true)

        ;(async () => {
            try {
                const duckdb = await import('@duckdb/duckdb-wasm')
                const BUNDLES = duckdb.getJsDelivrBundles()
                const bundle  = await duckdb.selectBundle(BUNDLES)

                const workerUrl = URL.createObjectURL(
                    new Blob([`importScripts("${bundle.mainWorker}");`], { type: 'text/javascript' })
                )
                const worker = new Worker(workerUrl)
                const logger = new duckdb.ConsoleLogger()
                const db     = new duckdb.AsyncDuckDB(logger, worker)

                await db.instantiate(bundle.mainModule, bundle.pthreadWorker)
                URL.revokeObjectURL(workerUrl)

                const conn = await db.connect()

                // Create the assets table
                await conn.query(`
                    CREATE TABLE IF NOT EXISTS assets (
                        id          VARCHAR,
                        name        VARCHAR,
                        mime_type   VARCHAR,
                        ext         VARCHAR,
                        folder_name VARCHAR,
                        size        BIGINT,
                        views       INTEGER,
                        created_at  TIMESTAMP
                    )
                `)

                dbRef.current   = db
                connRef.current = conn
                setReady(true)
            } catch (err) {
                console.error('[useAnalyticsDB] init failed:', err)
                setError(err.message)
            } finally {
                setInitialising(false)
            }
        })()
    }, [])

    // ── 2. Run all analytics queries ─────────────────────────────────────────
    const runQueries = useCallback(async (conn) => {
        // Top 10 by views
        const top10Res = await conn.query(`
            SELECT id, name, mime_type, ext, folder_name, size, views
            FROM   assets
            WHERE  views > 0
            ORDER  BY views DESC, name ASC
            LIMIT  10
        `)
        setTopFiles(arrowToObjects(top10Res))

        // All files sorted by views
        const allRes = await conn.query(`
            SELECT id, name, mime_type, ext, folder_name, size, views, created_at
            FROM   assets
            ORDER  BY views DESC, name ASC
        `)
        setAllFiles(arrowToObjects(allRes))

        // Type breakdown – top 8 types + "Other"
        const typeRes = await conn.query(`
            WITH counts AS (
                SELECT
                    UPPER(ext)            AS file_type,
                    COUNT(*)              AS total_files,
                    SUM(views)            AS total_views,
                    SUM(size)             AS total_size
                FROM assets
                GROUP BY ext
                ORDER BY total_views DESC
            )
            SELECT * FROM counts LIMIT 8
        `)
        setTypeBreakdown(arrowToObjects(typeRes))

        // Insights
        const insightRes = await conn.query(`
            SELECT
                COUNT(*)           AS total_files,
                SUM(views)         AS total_views,
                MAX(views)         AS max_views,
                SUM(size)          AS total_size,
                COUNT(DISTINCT ext) AS unique_types,
                (SELECT name  FROM assets ORDER BY views DESC LIMIT 1) AS top_file,
                (SELECT ext   FROM assets WHERE views > 0
                    GROUP BY ext ORDER BY SUM(views) DESC LIMIT 1)     AS top_type
            FROM assets
        `)
        const row = arrowToObjects(insightRes)[0] || {}
        setInsights(row)
    }, [])

    // ── 3. Upsert data whenever rawData or ready state changes ───────────────
    useEffect(() => {
        if (!ready || !connRef.current) return

        ;(async () => {
            try {
                const conn = connRef.current
                await conn.query(`DELETE FROM assets`)

                if (!rawData?.length) {
                    setTopFiles([])
                    setAllFiles([])
                    setTypeBreakdown([])
                    setInsights({
                        total_files: 0,
                        total_views: 0,
                        max_views: 0,
                        total_size: 0,
                        unique_types: 0,
                        top_file: null,
                        top_type: null,
                    })
                    return
                }

                await conn.query('BEGIN TRANSACTION')
                const stmt = await conn.prepare(
                    'INSERT INTO assets VALUES (?, ?, ?, ?, ?, ?, ?, CAST(? AS TIMESTAMP))'
                )
                try {
                    for (const a of rawData) {
                        let ext = ''
                        const name = a.originalName || ''
                        const lastDot = name.lastIndexOf('.')
                        if (lastDot > 0 && lastDot < name.length - 1) {
                            ext = name.substring(lastDot + 1).toLowerCase()
                        }

                        // Fallback to mimeType if extension is missing or looks like a full filename
                        if (!ext || ext.length > 12) {
                            if (a.mimeType) {
                                const m = a.mimeType.split('/')
                                if (m.length === 2) {
                                    ext = m[1].toLowerCase()
                                    if (ext.startsWith('vnd.')) ext = ext.split('.').pop()
                                    if (ext.startsWith('x-')) ext = ext.substring(2)
                                }
                            }
                        }
                        if (!ext || ext.length > 12) ext = 'unknown'

                        await stmt.query(
                            String(a._id),
                            a.originalName || 'Untitled',
                            a.mimeType || 'unknown',
                            ext,
                            a.folderId?.name || 'Root',
                            Number(a.size || 0),
                            Number(a.views || 0),
                            a.createdAt ? new Date(a.createdAt).toISOString() : null
                        )
                    }
                    await conn.query('COMMIT')
                } catch (insertErr) {
                    await conn.query('ROLLBACK').catch(() => {})
                    throw insertErr
                } finally {
                    await stmt.close()
                }

                await runQueries(conn)
            } catch (err) {
                console.error('[useAnalyticsDB] data load failed:', err)
            }
        })()
    }, [ready, rawData, runQueries])

    // ── 4. Expose a live search query function ────────────────────────────────
    const searchFiles = useCallback(async (term) => {
        if (!connRef.current) return []
        const stmt = await connRef.current.prepare(`
            SELECT id, name, mime_type, ext, folder_name, size, views, created_at
            FROM   assets
            WHERE  name ILIKE ?
            ORDER  BY views DESC
            LIMIT  200
        `)
        try {
            const res = await stmt.query(`%${term || ''}%`)
            return arrowToObjects(res)
        } finally {
            await stmt.close()
        }
    }, [])

    return { ready, initialising, error, topFiles, allFiles, typeBreakdown, insights, searchFiles }
}

// ── Helper: convert Arrow Table to plain JS object array ─────────────────────
function arrowToObjects(table) {
    const result = []
    const schema = table.schema.fields.map(f => f.name)
    for (let i = 0; i < table.numRows; i++) {
        const obj = {}
        for (const col of schema) {
            const val = table.getChild(col)?.get(i)
            obj[col] = typeof val === 'bigint' ? Number(val) : val
        }
        result.push(obj)
    }
    return result
}
