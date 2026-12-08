import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from "@nestjs/common";
import { Response, Request, NextFunction } from "express";
import { InjectModel } from "@nestjs/mongoose";
import { User, UserDocumnet } from "src/schemas/userSchema";
import { Model, Types } from "mongoose";
import { JwtFunction } from "src/JWT/jwt.function";

@Injectable()
export class CheckAuthMware implements NestMiddleware {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocumnet>,
    private jwtFunction: JwtFunction,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    // [MARKED FIX]: Read JWT from cookie or Authorization Bearer header
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : undefined;
    const jwt = req.cookies?.jwt || bearerToken;

    if (jwt) {
      // [MARKED FIX]: Handle expired/invalid JWT safely and validate ObjectId before findById
      try {
        const result = this.jwtFunction.verifyToken(jwt);

        console.log("Hello from The CheckAuthMiddleware");

        if (result.success && result.id && Types.ObjectId.isValid(String(result.id))) {
          const currentUser = await this.userModel.findById(result.id);
          req["user"] = currentUser;
        }
      } catch (error) {
        if (error instanceof UnauthorizedException) {
          throw error;
        }
        throw new UnauthorizedException("Invalid or expired token");
      }
    }

    return next();
  }
}