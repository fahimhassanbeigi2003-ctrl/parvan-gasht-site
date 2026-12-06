'use strict';
const crypto=require('node:crypto'),{clean}=require('./travel-source-rules');
async function init(pool){await pool.query("CREATE TABLE IF NOT EXISTS travel_source_draft (id INTEGER PRIMARY KEY CHECK(id=1), content JSONB NOT NULL, revision UUID NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())");}
async function read(pool){await init(pool);const r=(await pool.query("SELECT content,revision,updated_at FROM travel_source_draft WHERE id=1")).rows[0];return {draft:r?clean(r.content):null,revision:r?.revision??null,updatedAt:r?.updated_at??null};}
async function save(pool,b,expected){const data=clean(b);if(!data)return null;await init(pool);const rev=crypto.randomUUID();const r=expected===null?await pool.query("INSERT INTO travel_source_draft(id,content,revision) VALUES(1,$1::jsonb,$2) ON CONFLICT DO NOTHING",[JSON.stringify(data),rev]):await pool.query("UPDATE travel_source_draft SET content=$1::jsonb,revision=$2,updated_at=now() WHERE id=1 AND revision=$3",[JSON.stringify(data),rev,expected]);return r.rowCount?read(pool):null;}
module.exports={read,save};
