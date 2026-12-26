import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IReadState extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  roomId: Types.ObjectId;
  lastReadAt: Date;
  updatedAt: Date;
}

const readStateSchema = new Schema<IReadState>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    lastReadAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

readStateSchema.index({ userId: 1, roomId: 1 }, { unique: true });

export const ReadState = mongoose.model<IReadState>('ReadState', readStateSchema);
