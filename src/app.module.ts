import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserModule } from './user/user.module';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CheckAuthMware } from './middleware/auth.middleware/checkAuth.mware';


import { JwtModule } from '@nestjs/jwt';
import { JwtFunction } from './JWT/jwt.function';
import { ProductModule } from './product/product.module';
import { OrderModule } from './order/order.module';
import { CardModule } from './card/card.module';
import { FundModule } from './fund/fund.module';

@Module({
  controllers: [AppController],
  providers: [AppService, JwtFunction],
  imports: [UserModule,ConfigModule.forRoot({
         isGlobal: true,
         envFilePath: ".env"
      }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService)=>{
        const user = encodeURIComponent(config.getOrThrow<string>('MONGO_INITDB_ROOT_USERNAME'));
        const pass = encodeURIComponent(config.getOrThrow<string>('MONGO_INITDB_ROOT_PASSWORD'));
        const db = config.getOrThrow<string>('DB_NAME');
        const host = config.get<string>('MONGO_HOST', 'localhost');
        const port = config.getOrThrow<string>('MONGO_PORT');
        return {
          uri: `mongodb://${user}:${pass}@${host}:${port}/${db}?authSource=admin`,
        };
      }
    }),
    JwtModule.register({
    secret: process.env.SECRET_JWT_TOKEN ,
    signOptions: {expiresIn: "1h"}
  }), ProductModule, OrderModule, CardModule, FundModule, ],
  exports:[JwtFunction]
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CheckAuthMware).forRoutes("/");
  }
}
