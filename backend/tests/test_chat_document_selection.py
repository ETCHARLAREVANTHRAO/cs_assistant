import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

from app.core import rag, vectorstore
from app.models import ChatRequest


class ChatDocumentSelectionTests(unittest.TestCase):
    def test_empty_selection_skips_all_document_lookups(self):
        with (
            patch.object(rag, "_named_document_matches") as named,
            patch.object(rag, "search_document_matches") as semantic,
        ):
            self.assertEqual(rag._search_docs_sync("Explain my notes", "user", "hybrid", []), ("", []))
        named.assert_not_called()
        semantic.assert_not_called()

    def test_named_lookup_ignores_inactive_personal_files(self):
        with (
            patch.object(rag.firestore_service, "list_documents", return_value=["active.txt", "inactive.txt"]),
            patch.object(rag.firestore_service, "get_document", return_value={"text": "Selected material"}) as fetch,
            patch.object(rag, "search_document_matches", return_value=[]) as semantic,
            patch.object(rag, "_log"),
        ):
            context, sources = rag._search_docs_sync(
                "Compare active.txt with inactive.txt", "user", "local", ["active.txt"],
            )
        self.assertEqual(sources, ["My Docs: active.txt"])
        self.assertIn("Selected material", context)
        fetch.assert_called_once_with("user", "active.txt")
        semantic.assert_called_once_with(
            "Compare active.txt with inactive.txt", user_id="user", knowledge_mode="local",
            active_doc_names={"active.txt"},
        )

    def test_vector_search_filters_by_owner_and_filename_before_ranking(self):
        client = Mock()
        query = client.table.return_value.select.return_value
        query.eq.return_value = query
        query.gt.return_value = query
        query.order.return_value = query
        query.limit.return_value = query
        query.execute.side_effect = [
            SimpleNamespace(data=[
                {"id": 1, "source": "active.txt", "content": "Less relevant", "embedding": "[0,1]"},
                {"id": 2, "source": "active.txt", "content": "Most relevant", "embedding": [1, 0]},
            ]),
            SimpleNamespace(data=[]),
        ]
        with (
            patch.object(vectorstore, "get_vectorstore", return_value=client),
            patch.object(vectorstore, "get_embeddings", return_value=Mock(embed_query=Mock(return_value=[1, 0]))),
        ):
            matches = vectorstore.search_document_matches("Question", "user", 1, "local", {"active.txt"})
        self.assertEqual([match["content"] for match in matches], ["Most relevant"])
        self.assertEqual(query.eq.call_args_list[0].args, ("user_id", "user"))
        self.assertEqual(query.eq.call_args_list[1].args, ("source", "active.txt"))
        client.rpc.assert_not_called()

    def test_request_distinguishes_omitted_and_empty_selection(self):
        self.assertIsNone(ChatRequest(message="Question").active_doc_names)
        self.assertEqual(ChatRequest(message="Question", active_doc_names=[]).active_doc_names, [])


class ChatDocumentHistoryTests(unittest.IsolatedAsyncioTestCase):
    async def test_general_chat_excludes_earlier_document_grounded_answers(self):
        model = Mock(ainvoke=AsyncMock(side_effect=[
            SimpleNamespace(content="A private passage from notes.txt", tool_calls=[]),
            SimpleNamespace(content="General answer", tool_calls=[]),
        ]))
        model.bind_tools.return_value = model
        with (
            patch.object(rag, "_conversation_history", {}),
            patch.object(rag, "_get_llm", return_value=model),
            patch.object(rag, "_search_docs_sync", return_value=("", [])),
            patch.object(rag, "_log"),
            patch("app.core.concept_service.classify_intent_and_roadmap", return_value=("OTHER", None)),
        ):
            await rag.chat("Summarize notes.txt", "user", "local", ["notes.txt"])
            await rag.chat("What does it say?", "user", "local", [])
        messages = model.ainvoke.await_args.args[0]
        self.assertNotIn("A private passage", " ".join(message.content for message in messages))
        self.assertEqual(messages[-2].content, "What does it say?")
        model.bind_tools.assert_called_once()
