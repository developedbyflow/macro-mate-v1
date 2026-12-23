package com.macromate.kitchens;

record RegisterRequest(String email, String displayName, String password) {
    RegisterRequest {
        email = email == null ? "" : email.trim();
        displayName = displayName == null ? "" : displayName.trim();
        password = password == null ? "" : password;
    }

    /** Never the password: records print all their fields, and this could end up in a log. */
    @Override
    public String toString() {
        return "RegisterRequest[email=" + email + "]";
    }
}
