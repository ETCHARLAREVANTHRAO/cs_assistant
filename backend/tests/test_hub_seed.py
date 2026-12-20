"""Offline editorial consistency checks for the bundled (trusted) Hub content."""

from graphlib import TopologicalSorter
import json
from pathlib import Path

import pytest

from app.knowledge_hub.catalog_schema import Curriculum


HUB = Path(__file__).resolve().parents[1] / "app" / "knowledge_hub"


@pytest.fixture(scope="module")
def catalog():
    return Curriculum.model_validate_json((HUB / "seed_data.json").read_bytes())


def test_subject_placements_and_prerequisites(catalog):
    domains = {d.slug for d in catalog.domains}
    assert {"computer-science", "artificial-intelligence"} <= domains
    subjects = [s.slug for d in catalog.domains for cat in d.categories for s in cat.subjects]
    assert len(subjects) == len(set(subjects)) >= 94
    concepts = {c.slug: c for c in catalog.concepts}
    assert len(concepts) >= 25
    for concept in concepts.values():
        assert set(concept.subjects) <= set(subjects), concept.slug
        assert set(concept.prerequisites + concept.related) <= concepts.keys(), concept.slug
    TopologicalSorter({c.slug: c.prerequisites for c in catalog.concepts}).prepare()
    for path, _, slugs in json.loads((HUB / "paths.json").read_bytes()):
        assert set(slugs) <= concepts.keys(), path


def test_concept_material_and_resource_identity(catalog):
    resources = {}
    for concept in catalog.concepts:
        content = concept.content
        assert content.diagrams and content.notes and content.applications, concept.slug
        assert any(code.language == "javascript" and "console.log(" in code.source
                   for code in content.code), concept.slug
        assert content.resources, concept.slug
        assert len({r.url for r in content.resources}) == len(content.resources)
        for ref in content.resources:
            identity = (ref.type, ref.source, ref.title)
            assert resources.setdefault(ref.url, identity) == identity
        for blocks in (content.overview, content.notes):
            assert len({b.order for b in blocks}) == len(blocks)


@pytest.mark.parametrize("subject,slug,visualizer", [
    ("data-structures-and-algorithms", "binary-search", "binary-search"),
    ("large-language-models", "transformer-architecture", "attention"),
])
def test_initial_learning_flows(catalog, subject, slug, visualizer):
    lesson = next(c for c in catalog.concepts if c.slug == slug)
    assert subject in lesson.subjects
    assert lesson.related
    assert any(v.slug == visualizer for v in lesson.content.visualizers)
    assert any(r.type == "video" and r.url.startswith("https://www.youtube.com/watch?v=")
               for r in lesson.content.resources)
