import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IMessage extends Document {
  _id: Types.ObjectId;
  roomId: Types.ObjectId;
  senderId: Types.ObjectId;
  content: string;
  clientTempId?: string | null;
  editedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 4000,
    },
    clientTempId: {
      type: String,
      default: null,
      maxlength: 100,
    },
    editedAt: {
      type: Date,
      default: null,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Fast reverse-chronological cursor pagination within a room
messageSchema.index({ roomId: 1, createdAt: -1, _id: -1 });
// Fast full-text search
messageSchema.index({ content: 'text' });
// Prevent duplicate clientTempId persistence from retries
messageSchema.index(
  { roomId: 1, senderId: 1, clientTempId: 1 },
  { unique: true, partialFilterExpression: { clientTempId: { $type: 'string' } } }
);

export const Message = mongoose.model<IMessage>('Message', messageSchema);
