import { Injectable, NestMiddleware } from "@nestjs/common";
import { Response, Request, NextFunction } from "express";
import { InjectModel } from "@nestjs/mongoose";
import { User, UserDocumnet } from "src/schemas/userSchema";
import { Model, Types } from "mongoose";
import { JwtFunction } from "src/JWT/jwt.function";

/**
 * Runs on every route. It only IDENTIFIES the user (cookie or Bearer token).
 * It never refuses a request: routes that need a login are protected by the
 * CheckAuth guard. This way an expired cookie can not block the login route.
 */
@Injectable()
export class CheckAuthMware implements NestMiddleware {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocumnet>,
    private jwtFunction: JwtFunction,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : undefined;
    const jwt = req.cookies?.jwt || bearerToken;

    if (jwt) {
      try {
        const result = this.jwtFunction.verifyToken(jwt);

        if (result.success && result.id && Types.ObjectId.isValid(String(result.id))) {
          req["user"] = await this.userModel.findById(result.id);
        }
      } catch {
        // Expired or invalid token: the request continues as anonymous.
      }
    }

    return next();
  }
}
