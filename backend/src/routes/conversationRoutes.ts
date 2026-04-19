import { Router } from "express";
import { getConversations, createConversation, getMessages, createGroup, joinGroup, getConversationById } from "../controllers/conversationController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", authenticate, getConversations);
router.get("/:id", authenticate, getConversationById);
router.post("/", authenticate, createConversation);
router.post("/rooms", authenticate, createGroup);
router.patch("/rooms/:id/join", authenticate, joinGroup);
router.get("/:id/messages", authenticate, getMessages);

export default router;
