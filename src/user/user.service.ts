import { Injectable, Logger } from '@nestjs/common';
import { errorResponse } from 'src/common/errors';
import { Model } from 'mongoose';
import * as argon2 from 'argon2';
import { User, UserDocumnet, UserSchema } from 'src/schemas/userSchema';
import { InjectModel } from '@nestjs/mongoose';
import { CreateUserDto, SignUserDto } from './UserDto/UserDto';
import { JwtFunction } from 'src/JWT/jwt.function';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);
    constructor(@InjectModel(User.name) private userModel: Model<UserDocumnet>,
    private jwtFunction: JwtFunction
){}

    async signUpUser(user: CreateUserDto){
        const { name, email, password} = user;

        if(!email || !password || !name){
            return { success: false, message: "All Fields Are Required"};
        }
        if(password.length < 6){
            return { success: false, message: "The Password Must Be At Least 6 Numbers"}
        }
        try{
            const userExist: User | null = await this.userModel.findOne({email});
            if(userExist?.email){
                return { success: false, message: "This Email Is Already In Use. GO And Signin "}
            }

            // Never store the password itself: store an argon2 hash of it.
            const hashedPassword = await argon2.hash(password);
            const newUser = await this.userModel.create({ name, email, password: hashedPassword})

            // Return only public fields. The password (even hashed) never leaves the server.
            return { success: true, message: "The User Created Correctly", user: { id: newUser._id, name: newUser.name, email: newUser.email }}
        }
        catch(err){
            return errorResponse(this.logger, err)
        }
    }

    async signInUser(user: SignUserDto){
        const { email, password} = user;

        if(!email || !password){
            return { success: false, message: "All Fields Are Required"}
        }

        try {
            const userExisit: User | null | any  = await this.userModel.findOne({email})

            if(!userExisit?.email){
                return { success: false, message: "This User Is Not Exist. Go And SignUp(Create Account)"}
            }
            
            // argon2.verify(hash, plain) re-hashes the plain password and compares.
            const match: boolean = await argon2.verify(userExisit.password, password);

            if(match){
                 const token = this.jwtFunction.createToken({ id: userExisit._id, name: userExisit.email })
                return { success: true, message: "The User LoggedIn Suceessfully", token}
            }
            else {
                return { success: false, message: "The Password Is not Correct Try Another One"}
            }
        }
        catch(err){
            return errorResponse(this.logger, err)
        }
    }
}
