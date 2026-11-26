import express from "express";
import {
	getAllUsers,
	getUserByAuth,
	getUserById,
} from "../controllers/user-controller.js";
import { authenticate } from "../middleware/auth/authentication-handler.js";
import { authorizeWithoutId } from "../middleware/auth/authorization-handler.js";

const router = express.Router();

//user routes
router.get("/me", authenticate, getUserByAuth);

//admin routes
router.get("/", authenticate, authorizeWithoutId(["admin"]), getAllUsers);
router.get("/:id", authenticate, authorizeWithoutId(["admin"]), getUserById);

export default router;
