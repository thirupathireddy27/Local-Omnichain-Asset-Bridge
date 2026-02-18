import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Fix __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class Database {
    constructor(dbPath) {
        this.dbPath = dbPath || process.env.DB_PATH || path.join(__dirname, 'processed_nonces.db');

        // Ensure directory exists
        const dir = path.dirname(this.dbPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        const sqlite3Verbose = sqlite3.verbose();
        this.db = new sqlite3Verbose.Database(this.dbPath, (err) => {
            if (err) {
                console.error('Error opening database', err.message);
            } else {
                console.log('Connected to the SQLite database.');
                this.init();
            }
        });
    }

    init() {
        this.db.run(`CREATE TABLE IF NOT EXISTS processed_nonces (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chain_id INTEGER,
            nonce INTEGER,
            unique(chain_id, nonce)
        )`);
    }

    async isProcessed(chainId, nonce) {
        return new Promise((resolve, reject) => {
            this.db.get(
                `SELECT * FROM processed_nonces WHERE chain_id = ? AND nonce = ?`,
                [chainId, nonce],
                (err, row) => {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(!!row);
                    }
                }
            );
        });
    }

    async markProcessed(chainId, nonce) {
        return new Promise((resolve, reject) => {
            this.db.run(
                `INSERT INTO processed_nonces (chain_id, nonce) VALUES (?, ?)`,
                [chainId, nonce],
                function (err) {
                    if (err) {
                        // Ignore unique constraint violations (already processed)
                        if (err.message.includes('UNIQUE constraint failed')) {
                            resolve();
                        } else {
                            reject(err);
                        }
                    } else {
                        resolve();
                    }
                }
            );
        });
    }

    close() {
        this.db.close();
    }
}

export default Database;
