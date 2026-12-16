import {
    CallableRequest,
    HttpsError,
} from "firebase-functions/v2/https";
import {getAuth} from "firebase-admin/auth";
import {getStokerFirestore} from "@stoker-platform/node-client";

export const customToken = async (request: CallableRequest) => {
    const auth = getAuth();
    const user = request.auth?.uid;
    const token = request.auth?.token;
    if (!user) {
        throw new HttpsError("unauthenticated", "User is not authenticated");
    }
    const permissionDenied = new HttpsError(
        "permission-denied",
        "User does not have permission to create a custom token",
    );
    if (!(token?.tenant && token?.collection && token?.role && token?.doc)) {
        throw permissionDenied;
    }

    let claims;
    let permissions;
    try {
        const userRecord = await auth.getUser(user);
        if (userRecord.disabled) throw permissionDenied;
        claims = userRecord.customClaims;
        if (!(
            claims?.tenant &&
            claims?.collection &&
            claims?.role &&
            claims?.doc
        )) {
            throw permissionDenied;
        }
        const db = getStokerFirestore();
        const permissionsSnapshot = await db
            .collection("tenants")
            .doc(claims.tenant)
            .collection("system_user_permissions")
            .doc(user)
            .get();
        permissions = permissionsSnapshot.data();
    } catch {
        throw permissionDenied;
    }
    if (!permissions?.Enabled || permissions.Role !== claims.role) {
        throw permissionDenied;
    }

    try {
        const customToken = await auth.createCustomToken(user, {
            tenant: claims.tenant,
            collection: claims.collection,
            role: claims.role,
            doc: claims.doc,
        });
        return {customToken};
    } catch {
        throw new HttpsError("internal", "Failed to create custom token");
    }
};
