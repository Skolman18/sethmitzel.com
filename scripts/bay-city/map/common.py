import pyproj,numpy as np
LON=-100.8455+820*.048/1132;LAT=46.7680714-580*.0411428/970;D=494.52
P=pyproj.Proj(f'+proj=tmerc +lat_0={LAT} +lon_0={LON} +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m')
def xz(lon,lat):x,y=P(lon,lat);return x,-np.asarray(y)
def ll(x,z):return P(x,-np.asarray(z),inverse=True)
