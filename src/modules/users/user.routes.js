import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

export function createUserRoutes({ verifyToken, verifySeller, verifyAdmin }) {
  const router = Router();

  const findUserCollection = async (db, id) => {
    const query = ObjectId.isValid(id) ? { _id: new ObjectId(id) } : { id };
    if (await db.collection("user").findOne(query)) return { col: "user", query };
    return { col: "users", query };
  };

  // Public: Featured Creators
  router.get("/creators", async (_req, res, next) => {
    try {
      const db = getDB();
      const creators = await db
        .collection("products")
        .aggregate([
          { $match: { status: "approved" } },
          {
            $group: {
              _id: "$sellerId",
              name: { $first: "$sellerName" },
              image: { $first: "$sellerImage" },
              verified: { $first: "$sellerVerified" },
              productCount: { $sum: 1 },
              totalSales: { $sum: "$totalSales" },
            },
          },
          { $sort: { productCount: -1, totalSales: -1 } },
          { $limit: 4 },
        ])
        .toArray();
      res.json({ success: true, data: creators });
    } catch (err) {
      next(err);
    }
  });

  // Get Own Profile
  router.get("/me", verifyToken, async (req, res, next) => {
    try {
      const db = getDB();
      const { col, query } = await findUserCollection(db, req.user.id);
      const user = await db.collection(col).findOne(query, { projection: { password: 0 } });
      res.json({ success: true, data: user || req.user });
    } catch (err) {
      next(err);
    }
  });

  // Update Own Profile (initial buyer/seller role locked on first setup; post-creation changes blocked)
  router.patch("/me", verifyToken, async (req, res, next) => {
    try {
      const db = getDB();
      const { name, image, phone, bio, role, storeName, storeDescription, portfolioUrl, storeLogo } = req.body;
      const { col, query } = await findUserCollection(db, req.user.id);
      const existing = await db.collection(col).findOne(query);

      const updateFields = { updatedAt: new Date() };
      if (name !== undefined && String(name).trim()) updateFields.name = String(name).trim();
      if (image !== undefined) updateFields.image = String(image).trim();
      if (phone !== undefined) updateFields.phone = String(phone).trim();
      if (bio !== undefined) updateFields.bio = String(bio).trim();

      // Lock initial role once (only buyer or seller; never admin)
      const isAlreadyLocked = Boolean(existing?.roleLocked);
      if (!isAlreadyLocked) {
        const chosenRole = ["buyer", "seller"].includes(role)
          ? role
          : ["buyer", "seller"].includes(existing?.role)
            ? existing.role
            : "buyer";
        updateFields.role = chosenRole;
        updateFields.roleLocked = true;
      }

      const effectiveRole = updateFields.role || existing?.role || req.user.role;
      if (effectiveRole === "seller") {
        if (storeName !== undefined) updateFields["sellerProfile.storeName"] = String(storeName).trim();
        if (storeDescription !== undefined) updateFields["sellerProfile.storeDescription"] = String(storeDescription).trim();
        if (portfolioUrl !== undefined) updateFields["sellerProfile.portfolioUrl"] = String(portfolioUrl).trim();
        if (storeLogo !== undefined) updateFields["sellerProfile.storeLogo"] = String(storeLogo).trim();
      }

      await db.collection(col).updateOne(query, { $set: updateFields });

      // Keep seller display name & avatar synced on their products
      if (effectiveRole === "seller" && (updateFields.name || updateFields.image)) {
        const productSync = {};
        if (updateFields.name) productSync.sellerName = updateFields.name;
        if (updateFields.image) productSync.sellerImage = updateFields.image;
        await db.collection("products").updateMany({ sellerId: req.user.id }, { $set: productSync });
      }

      const updatedUser = await db.collection(col).findOne(query, { projection: { password: 0 } });
      res.json({ success: true, message: "Profile updated successfully.", data: updatedUser });
    } catch (err) {
      next(err);
    }
  });

  // Optional 1: Wishlist
  router.get("/wishlist", verifyToken, async (req, res, next) => {
    try {
      const db = getDB();
      const { col, query } = await findUserCollection(db, req.user.id);
      const user = await db.collection(col).findOne(query);
      const ids = (user?.wishlist || []).filter(ObjectId.isValid).map((id) => new ObjectId(id));
      const products = ids.length
        ? await db.collection("products").find({ _id: { $in: ids }, status: "approved" }).toArray()
        : [];
      res.json({ success: true, data: products, ids: user?.wishlist || [] });
    } catch (err) {
      next(err);
    }
  });

  router.post("/wishlist/toggle", verifyToken, async (req, res, next) => {
    try {
      const db = getDB();
      const { productId } = req.body;
      if (!ObjectId.isValid(productId)) return res.status(400).json({ success: false, message: "Invalid product ID." });
      const { col, query } = await findUserCollection(db, req.user.id);
      const user = await db.collection(col).findOne(query);
      const exists = (user?.wishlist || []).includes(productId);
      if (exists) {
        await db.collection(col).updateOne(query, { $pull: { wishlist: productId } });
        return res.json({ success: true, saved: false, message: "Removed from wishlist." });
      }
      await db.collection(col).updateOne(query, { $addToSet: { wishlist: productId } });
      res.json({ success: true, saved: true, message: "Added to wishlist!" });
    } catch (err) {
      next(err);
    }
  });

  // Role Lock: Self-service buyer-to-seller upgrade is permanently disabled
  router.post("/become-seller", verifyToken, async (_req, res) => {
    return res.status(403).json({
      success: false,
      message: "Account role is locked. Create a separate seller account to sell.",
    });
  });

  // Optional 4: Seller Verification Request
  router.post("/seller-verification", verifySeller, async (req, res, next) => {
    try {
      const db = getDB();
      const { portfolioLink, identityNote } = req.body;
      if (!portfolioLink || !identityNote) {
        return res.status(400).json({ success: false, message: "Portfolio link and verification note are required." });
      }
      const { col, query } = await findUserCollection(db, req.user.id);
      await db.collection(col).updateOne(query, {
        $set: {
          sellerVerification: {
            portfolioLink: portfolioLink.trim(),
            identityNote: identityNote.trim(),
            status: "pending",
            submittedAt: new Date(),
          },
        },
      });
      res.json({ success: true, message: "Verification request submitted for Admin review." });
    } catch (err) {
      next(err);
    }
  });

  // Admin: List All Users
  router.get("/admin/all", verifyAdmin, async (_req, res, next) => {
    try {
      const db = getDB();
      const users = await db.collection("user").find({}, { projection: { password: 0 } }).sort({ createdAt: -1 }).toArray();
      res.json({ success: true, data: users });
    } catch (err) {
      next(err);
    }
  });

  // Admin: Block/Unblock only (role changes blocked to enforce role lock)
  router.patch("/admin/:id", verifyAdmin, async (req, res, next) => {
    try {
      const db = getDB();
      const { role, status } = req.body;
      if (role !== undefined) {
        return res.status(403).json({ success: false, message: "Account roles are locked after creation." });
      }
      const { col, query } = await findUserCollection(db, req.params.id);
      const target = await db.collection(col).findOne(query);
      if (!target) return res.status(404).json({ success: false, message: "User not found." });

      if (target.role === "admin" && status === "blocked") {
        const adminCount = await db.collection(col).countDocuments({ role: "admin", status: { $ne: "blocked" } });
        if (adminCount <= 1) {
          return res.status(400).json({ success: false, message: "Cannot block the only active Admin." });
        }
      }

      const update = {};
      if (["active", "blocked"].includes(status)) update.status = status;

      await db.collection(col).updateOne(query, { $set: update });
      res.json({ success: true, message: "User status updated." });
    } catch (err) {
      next(err);
    }
  });

  // Admin: Seller application role switching disabled (role lock)
  router.patch("/admin/seller-application/:id", verifyAdmin, async (_req, res) => {
    return res.status(403).json({
      success: false,
      message: "Role switching is disabled. Accounts stay locked to their registration role.",
    });
  });

  // Admin: Approve/Reject Seller Verification Badge
  router.patch("/admin/seller-verification/:id", verifyAdmin, async (req, res, next) => {
    try {
      const db = getDB();
      const { action } = req.body;
      if (!["approved", "rejected"].includes(action)) {
        return res.status(400).json({ success: false, message: "Action must be approved or rejected." });
      }
      const { col, query } = await findUserCollection(db, req.params.id);
      const verified = action === "approved";
      await db.collection(col).updateOne(query, {
        $set: {
          "sellerVerification.status": action,
          "sellerVerification.reviewedAt": new Date(),
          isVerifiedSeller: verified,
        },
      });
      await db.collection("products").updateMany({ sellerId: req.params.id }, { $set: { sellerVerified: verified } });
      res.json({ success: true, message: `Seller verification ${action}.` });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
