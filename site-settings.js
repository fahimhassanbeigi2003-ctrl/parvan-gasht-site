'use strict';
const crypto=require('node:crypto');
const {defaults,clean}=require('./site-settings-rules');
const revision=()=>crypto.randomUUID();
async function init(pool){
 await pool.query("CREATE TABLE IF NOT EXISTS site_settings_state (id INTEGER PRIMARY KEY CHECK(id=1), draft JSONB NOT NULL, draft_version TEXT NOT NULL, published JSONB, published_version TEXT, published_at TIMESTAMPTZ)");
 await pool.query("INSERT INTO site_settings_state(id,draft,draft_version) VALUES(1,$1::jsonb,$2) ON CONFLICT(id) DO NOTHING",[JSON.stringify(defaults),revision()]);
}
async function read(pool){await init(pool);const r=(await pool.query("SELECT draft,draft_version,published,published_version,published_at FROM site_settings_state WHERE id=1")).rows[0];return {draft:clean(r.draft),version:r.draft_version,published:clean(r.published),publishedVersion:r.published_version,publishedAt:r.published_at};}
async function publicRead(pool){const r=(await pool.query("SELECT published FROM site_settings_state WHERE id=1")).rows[0];return clean(r?.published);}
async function save(pool,value,expected){const data=clean(value);if(!data)return null;await init(pool);const r=await pool.query("UPDATE site_settings_state SET draft=$1::jsonb,draft_version=$2 WHERE id=1 AND draft_version=$3",[JSON.stringify(data),revision(),expected]);return r.rowCount?read(pool):null;}
async function publish(pool,expected){await init(pool);const r=await pool.query("UPDATE site_settings_state SET published=draft,published_version=draft_version,published_at=now() WHERE id=1 AND draft_version=$1",[expected]);return r.rowCount?read(pool):null;}
async function withdraw(pool){await init(pool);await pool.query("UPDATE site_settings_state SET published=NULL,published_version=NULL,published_at=NULL WHERE id=1");return read(pool);}
module.exports={read,publicRead,save,publish,withdraw};
