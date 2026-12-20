-- Initial Knowledge Hub DDL. Run python -m app.knowledge_hub migrate to seed.

BEGIN;

CREATE SCHEMA IF NOT EXISTS knowledge_hub;

REVOKE ALL ON SCHEMA knowledge_hub FROM PUBLIC;

SET LOCAL search_path = knowledge_hub;

CREATE TABLE IF NOT EXISTS kh_admin_audit_logs (
	id SERIAL NOT NULL, 
	actor VARCHAR NOT NULL, 
	action VARCHAR NOT NULL, 
	target VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);

ALTER TABLE "kh_admin_audit_logs" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_collections (
	title VARCHAR NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (uid, title)
);

CREATE INDEX IF NOT EXISTS ix_kh_collections_uid ON kh_collections (uid);

ALTER TABLE "kh_collections" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_concepts (
	slug VARCHAR(120) NOT NULL, 
	title VARCHAR NOT NULL, 
	description TEXT NOT NULL, 
	status VARCHAR NOT NULL, 
	version INTEGER NOT NULL, 
	difficulty VARCHAR NOT NULL, 
	estimated_minutes INTEGER NOT NULL, 
	content JSON NOT NULL, 
	question JSON NOT NULL, 
	search_text TEXT NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (slug)
);

CREATE INDEX IF NOT EXISTS ix_kh_concepts_status ON kh_concepts (status);

CREATE INDEX IF NOT EXISTS kh_concept_search_idx ON kh_concepts USING gin (to_tsvector('simple'::regconfig, search_text));

ALTER TABLE "kh_concepts" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_content_versions (
	id SERIAL NOT NULL, 
	slug VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	payload JSON NOT NULL, 
	base_version INTEGER NOT NULL, 
	author VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS ix_kh_content_versions_slug ON kh_content_versions (slug);

CREATE INDEX IF NOT EXISTS ix_kh_content_versions_status ON kh_content_versions (status);

ALTER TABLE "kh_content_versions" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_domains (
	slug VARCHAR(120) NOT NULL, 
	title VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (slug)
);

ALTER TABLE "kh_domains" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_experiments (
	tool VARCHAR NOT NULL, 
	parameters JSON NOT NULL, 
	metrics JSON NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS ix_kh_experiments_uid ON kh_experiments (uid);

ALTER TABLE "kh_experiments" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_jobs (
	id VARCHAR NOT NULL, 
	actor VARCHAR NOT NULL, 
	key VARCHAR NOT NULL, 
	fingerprint VARCHAR NOT NULL, 
	kind VARCHAR NOT NULL, 
	payload JSON NOT NULL, 
	result JSON, 
	status VARCHAR NOT NULL, 
	attempts INTEGER NOT NULL, 
	available_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	lease VARCHAR, 
	failure VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (actor, key)
);

CREATE INDEX IF NOT EXISTS kh_job_poll ON kh_jobs (status, available_at);

ALTER TABLE "kh_jobs" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_migrations (
	version VARCHAR(80) NOT NULL, 
	PRIMARY KEY (version)
);

ALTER TABLE "kh_migrations" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_paths (
	template VARCHAR, 
	title VARCHAR NOT NULL, 
	steps JSON NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (uid, template)
);

CREATE INDEX IF NOT EXISTS ix_kh_paths_uid ON kh_paths (uid);

ALTER TABLE "kh_paths" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_resources (
	id SERIAL NOT NULL, 
	url VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	source VARCHAR NOT NULL, 
	type VARCHAR NOT NULL, 
	attributes JSON NOT NULL, 
	availability VARCHAR NOT NULL, 
	verified_at TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (url)
);

CREATE INDEX IF NOT EXISTS ix_kh_resources_type ON kh_resources (type);

ALTER TABLE "kh_resources" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_runs (
	language VARCHAR NOT NULL, 
	problem VARCHAR, 
	status VARCHAR NOT NULL, 
	output VARCHAR NOT NULL, 
	passed INTEGER NOT NULL, 
	total INTEGER NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS ix_kh_runs_uid ON kh_runs (uid);

ALTER TABLE "kh_runs" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_usage (
	model VARCHAR NOT NULL, 
	tokens INTEGER NOT NULL, 
	latency_ms INTEGER NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS ix_kh_usage_uid ON kh_usage (uid);

ALTER TABLE "kh_usage" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_user_projects (
	project VARCHAR NOT NULL, 
	submission VARCHAR, 
	reflection VARCHAR, 
	submitted_at TIMESTAMP WITH TIME ZONE, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (uid, project)
);

CREATE INDEX IF NOT EXISTS ix_kh_user_projects_uid ON kh_user_projects (uid);

ALTER TABLE "kh_user_projects" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_attempts (
	snapshot JSON NOT NULL, 
	answer INTEGER, 
	correct BOOLEAN, 
	submitted TIMESTAMP WITH TIME ZONE, 
	slug VARCHAR(120) NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(slug) REFERENCES kh_concepts (slug)
);

CREATE INDEX IF NOT EXISTS ix_kh_attempts_slug ON kh_attempts (slug);

CREATE INDEX IF NOT EXISTS ix_kh_attempts_uid ON kh_attempts (uid);

ALTER TABLE "kh_attempts" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_cards (
	front VARCHAR NOT NULL, 
	back VARCHAR NOT NULL, 
	due TIMESTAMP WITH TIME ZONE NOT NULL, 
	interval INTEGER NOT NULL, 
	repetitions INTEGER NOT NULL, 
	ease FLOAT NOT NULL, 
	slug VARCHAR(120) NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(slug) REFERENCES kh_concepts (slug)
);

CREATE INDEX IF NOT EXISTS ix_kh_cards_due ON kh_cards (due);

CREATE INDEX IF NOT EXISTS ix_kh_cards_slug ON kh_cards (slug);

CREATE INDEX IF NOT EXISTS ix_kh_cards_uid ON kh_cards (uid);

ALTER TABLE "kh_cards" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_categories (
	id SERIAL NOT NULL, 
	domain VARCHAR(120) NOT NULL, 
	slug VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (domain, slug), 
	FOREIGN KEY(domain) REFERENCES kh_domains (slug)
);

ALTER TABLE "kh_categories" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_concept_relationships (
	source VARCHAR(120) NOT NULL, 
	target VARCHAR(120) NOT NULL, 
	type VARCHAR NOT NULL, 
	PRIMARY KEY (source, target, type), 
	FOREIGN KEY(source) REFERENCES kh_concepts (slug), 
	FOREIGN KEY(target) REFERENCES kh_concepts (slug)
);

CREATE INDEX IF NOT EXISTS ix_kh_concept_relationships_target ON kh_concept_relationships (target);

ALTER TABLE "kh_concept_relationships" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_concept_resources (
	concept VARCHAR(120) NOT NULL, 
	resource_id INTEGER NOT NULL, 
	position INTEGER NOT NULL, 
	PRIMARY KEY (concept, resource_id), 
	FOREIGN KEY(concept) REFERENCES kh_concepts (slug), 
	FOREIGN KEY(resource_id) REFERENCES kh_resources (id)
);

CREATE INDEX IF NOT EXISTS ix_kh_concept_resources_resource_id ON kh_concept_resources (resource_id);

ALTER TABLE "kh_concept_resources" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_concept_terms (
	text VARCHAR NOT NULL, 
	concept VARCHAR(120) NOT NULL, 
	kind VARCHAR NOT NULL, 
	PRIMARY KEY (text, concept, kind), 
	FOREIGN KEY(concept) REFERENCES kh_concepts (slug)
);

CREATE INDEX IF NOT EXISTS ix_kh_concept_terms_concept ON kh_concept_terms (concept);

ALTER TABLE "kh_concept_terms" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_conversations (
	slug VARCHAR(120) NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(slug) REFERENCES kh_concepts (slug)
);

CREATE INDEX IF NOT EXISTS ix_kh_conversations_slug ON kh_conversations (slug);

CREATE INDEX IF NOT EXISTS ix_kh_conversations_uid ON kh_conversations (uid);

ALTER TABLE "kh_conversations" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_events (
	event_id VARCHAR NOT NULL, 
	event VARCHAR NOT NULL, 
	seconds INTEGER NOT NULL, 
	slug VARCHAR(120) NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (uid, event_id), 
	FOREIGN KEY(slug) REFERENCES kh_concepts (slug)
);

CREATE INDEX IF NOT EXISTS ix_kh_events_slug ON kh_events (slug);

CREATE INDEX IF NOT EXISTS ix_kh_events_uid ON kh_events (uid);

ALTER TABLE "kh_events" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_library (
	kind VARCHAR NOT NULL, 
	slug VARCHAR(120), 
	collection_id VARCHAR, 
	title VARCHAR NOT NULL, 
	body VARCHAR NOT NULL, 
	favorite BOOLEAN NOT NULL, 
	tags JSON NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(slug) REFERENCES kh_concepts (slug), 
	FOREIGN KEY(collection_id) REFERENCES kh_collections (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_kh_library_uid ON kh_library (uid);

ALTER TABLE "kh_library" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_milestones (
	enrollment_id VARCHAR NOT NULL, 
	milestone VARCHAR NOT NULL, 
	completed BOOLEAN NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (enrollment_id, milestone), 
	FOREIGN KEY(enrollment_id) REFERENCES kh_user_projects (id)
);

ALTER TABLE "kh_milestones" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_progress (
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	completed BOOLEAN NOT NULL, 
	practiced BOOLEAN NOT NULL, 
	passed BOOLEAN NOT NULL, 
	recalled BOOLEAN NOT NULL, 
	weak BOOLEAN NOT NULL, 
	slug VARCHAR(120) NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (uid, slug), 
	FOREIGN KEY(slug) REFERENCES kh_concepts (slug)
);

CREATE INDEX IF NOT EXISTS ix_kh_progress_slug ON kh_progress (slug);

CREATE INDEX IF NOT EXISTS ix_kh_progress_uid ON kh_progress (uid);

CREATE INDEX IF NOT EXISTS ix_kh_progress_updated_at ON kh_progress (updated_at);

ALTER TABLE "kh_progress" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_reviews (
	event_id VARCHAR NOT NULL, 
	card_id VARCHAR NOT NULL, 
	rating INTEGER NOT NULL, 
	interval INTEGER NOT NULL, 
	due TIMESTAMP WITH TIME ZONE NOT NULL, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (uid, event_id), 
	FOREIGN KEY(card_id) REFERENCES kh_cards (id)
);

CREATE INDEX IF NOT EXISTS ix_kh_reviews_uid ON kh_reviews (uid);

ALTER TABLE "kh_reviews" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_subjects (
	slug VARCHAR(120) NOT NULL, 
	title VARCHAR NOT NULL, 
	category_id INTEGER NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (slug), 
	FOREIGN KEY(category_id) REFERENCES kh_categories (id)
);

CREATE INDEX IF NOT EXISTS ix_kh_subjects_category_id ON kh_subjects (category_id);

ALTER TABLE "kh_subjects" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_turns (
	conversation_id VARCHAR NOT NULL, 
	question VARCHAR NOT NULL, 
	response VARCHAR NOT NULL, 
	citations JSON NOT NULL, 
	feedback BOOLEAN, 
	id VARCHAR NOT NULL, 
	uid VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(conversation_id) REFERENCES kh_conversations (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_kh_turns_conversation_id ON kh_turns (conversation_id);

CREATE INDEX IF NOT EXISTS ix_kh_turns_uid ON kh_turns (uid);

ALTER TABLE "kh_turns" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_modules (
	id SERIAL NOT NULL, 
	subject VARCHAR(120) NOT NULL, 
	title VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (subject, title), 
	FOREIGN KEY(subject) REFERENCES kh_subjects (slug)
);

ALTER TABLE "kh_modules" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_topics (
	id SERIAL NOT NULL, 
	module_id INTEGER NOT NULL, 
	path VARCHAR NOT NULL, 
	parent_id INTEGER, 
	title VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (module_id, path), 
	FOREIGN KEY(module_id) REFERENCES kh_modules (id), 
	FOREIGN KEY(parent_id) REFERENCES kh_topics (id)
);

ALTER TABLE "kh_topics" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS kh_concept_placements (
	topic_id INTEGER NOT NULL, 
	concept VARCHAR(120) NOT NULL, 
	position INTEGER NOT NULL, 
	PRIMARY KEY (topic_id, concept), 
	FOREIGN KEY(topic_id) REFERENCES kh_topics (id), 
	FOREIGN KEY(concept) REFERENCES kh_concepts (slug)
);

CREATE INDEX IF NOT EXISTS ix_kh_concept_placements_concept ON kh_concept_placements (concept);

ALTER TABLE "kh_concept_placements" ENABLE ROW LEVEL SECURITY;

COMMIT;
