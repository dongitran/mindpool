import mongoose, { Schema, Document } from 'mongoose';

export interface UserDocument extends Document {
  googleSub: string;
  email: string;
  name: string;
  avatarUrl: string;
  authProvider: 'google';
  lastLoginAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema(
  {
    googleSub: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    avatarUrl: { type: String, default: '' },
    authProvider: { type: String, default: 'google' },
    lastLoginAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const User = mongoose.model<UserDocument>('User', UserSchema);
