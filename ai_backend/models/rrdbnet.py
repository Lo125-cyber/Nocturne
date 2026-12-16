import torch
from torch import nn
from torch.nn import functional as F

class RDB(nn.Module):
    def __init__(self,nf=64,gc=32):
        super().__init__()
        for i in range(1,6):
            setattr(self,f'conv{i}',nn.Conv2d(nf+(i-1)*gc, gc if i<5 else nf,3,1,1))
    def forward(self,x):
        feats=[x]
        for i in range(1,5): feats.append(F.leaky_relu(getattr(self,f'conv{i}')(torch.cat(feats,1)),0.2))
        return x+0.2*self.conv5(torch.cat(feats,1))
class RRDB(nn.Module):
    def __init__(self):
        super().__init__(); self.rdb1=RDB(); self.rdb2=RDB(); self.rdb3=RDB()
    def forward(self,x): return x+0.2*self.rdb3(self.rdb2(self.rdb1(x)))
class RRDBNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.conv_first=nn.Conv2d(3,64,3,1,1)
        self.body=nn.Sequential(*[RRDB() for _ in range(6)])
        self.conv_body=nn.Conv2d(64,64,3,1,1)
        self.conv_up1=nn.Conv2d(64,64,3,1,1); self.conv_up2=nn.Conv2d(64,64,3,1,1)
        self.conv_hr=nn.Conv2d(64,64,3,1,1); self.conv_last=nn.Conv2d(64,3,3,1,1)
    def forward(self,x):
        f=self.conv_first(x); f=f+self.conv_body(self.body(f))
        f=F.leaky_relu(self.conv_up1(F.interpolate(f,scale_factor=2,mode='nearest')),0.2)
        f=F.leaky_relu(self.conv_up2(F.interpolate(f,scale_factor=2,mode='nearest')),0.2)
        return self.conv_last(F.leaky_relu(self.conv_hr(f),0.2))
