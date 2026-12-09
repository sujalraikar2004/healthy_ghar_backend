"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.comparePassword = exports.hashPassword = exports.PASSWORD_POLICY_MESSAGE = exports.PASSWORD_REGEX = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const env_1 = require("../config/env");
exports.PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+=])[A-Za-z\d@$!%*?&#^()_\-+=]{8,128}$/;
exports.PASSWORD_POLICY_MESSAGE = 'Password must be 8–128 characters and include uppercase, lowercase, number, and special character';
const hashPassword = async (plainPassword) => {
    const rounds = env_1.env.IS_TEST ? 10 : env_1.env.BCRYPT_SALT_ROUNDS;
    return bcryptjs_1.default.hash(plainPassword, rounds);
};
exports.hashPassword = hashPassword;
const comparePassword = async (plainPassword, hash) => {
    return bcryptjs_1.default.compare(plainPassword, hash);
};
exports.comparePassword = comparePassword;
