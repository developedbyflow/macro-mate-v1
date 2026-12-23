package com.macromate.auth;

record LoginRequest(String email, String password) {
    LoginRequest {
        email = email == null ? "" : email.trim();
        password = password == null ? "" : password;
    }

    /** Never the password: records print all their fields, and this could end up in a log. */
    @Override
    public String toString() {
        return "LoginRequest[email=" + email + "]";
    }
}
