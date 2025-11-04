import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Share,
  Alert,
  Image,
  SafeAreaView,
  Modal,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  CheckCircle,
  Download,
  Share2,
  Camera,
  Shield,
  Crown,
  X,
  Mail,
  Phone,
  MapPin,
  Calendar,
} from "lucide-react-native";
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import * as MediaLibrary from 'expo-media-library';
import { captureRef } from 'react-native-view-shot';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useSupabaseMember } from "@/hooks/supabase-member-context";
import { useHelpSettings } from "@/hooks/supabase-help-settings-context";
import QRCode from "react-native-qrcode-svg";
import { APP_LOGO_URL } from "@/constants/app";
import { formatDateToYYYYMMDD } from "@/constants/storage-utils";
import { Linking } from "react-native";
import { uploadMemberPhoto } from "@/constants/supabase-storage";
import { useAuth } from "@/hooks/auth-context";



export default function IDCardScreen() {
  const { member, updateMember } = useSupabaseMember();
  const { settings: helpSettings } = useHelpSettings();
  const { user } = useAuth();
  const [showCamera, setShowCamera] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(
    member?.photoUri && member.photoUri.trim() ? member.photoUri : null
  );
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  useEffect(() => {
    if (member?.photoUri && member.photoUri.trim()) {
      setPhotoUri(member.photoUri);
    }
  }, [member?.photoUri]);
  const [permission, requestPermission] = useCameraPermissions();
  const [mediaPermission, requestMediaPermission] = MediaLibrary.usePermissions();
  const cameraRef = useRef<CameraView>(null);
  const idCardRef = useRef<View>(null);
  const standardCardRef = useRef<View>(null);


  const handleShare = async () => {
    try {
      if (Platform.OS === "web") {
        Alert.alert("Share", "ID Card sharing is available on mobile devices");
        return;
      }

      if (!member) {
        Alert.alert("Error", "Member information is not available");
        return;
      }

      Alert.alert(
        "Generating PDF",
        "Creating your high-resolution digital ID card...",
        [{ text: "Please Wait" }]
      );

      console.log("Starting PDF generation...");
      
      // Determine which card reference to use
      const cardRef = member?.isExecom ? idCardRef : standardCardRef;
      
      if (!cardRef || !cardRef.current) {
        console.error("Card ref not available");
        Alert.alert("Error", "Unable to capture ID card. Please try again.");
        return;
      }

      // Capture the ID card as base64 image with high quality
      console.log("Capturing ID card as image...");
      const uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: 'base64',
      });
      
      console.log("ID card captured successfully");

      // Create HTML for PDF with high-quality image
      // Using A4 page size (595x842 pts) with proper scaling to fit the entire ID card
      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
              }
              
              @page {
                size: A4 portrait;
                margin: 20mm 15mm;
              }
              
              html, body {
                width: 100%;
                height: 100%;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
              }
              
              body {
                display: flex;
                flex-direction: column;
                justify-content: flex-start;
                align-items: center;
                padding: 0;
                background: #ffffff;
              }
              
              .container {
                width: 100%;
                max-width: 100%;
                display: flex;
                flex-direction: column;
                align-items: center;
              }
              
              .header {
                text-align: center;
                margin-bottom: 20px;
                width: 100%;
              }
              
              .header h1 {
                font-size: 22px;
                font-weight: 700;
                color: #1e293b;
                margin-bottom: 6px;
              }
              
              .header p {
                font-size: 14px;
                color: #64748b;
              }
              
              .id-card-wrapper {
                width: 100%;
                max-width: 480px;
                display: flex;
                justify-content: center;
                align-items: center;
                margin-bottom: 20px;
              }
              
              .id-card {
                width: 100%;
                max-width: 100%;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
                border-radius: 12px;
                overflow: hidden;
                background: white;
              }
              
              .id-card img {
                width: 100%;
                height: auto;
                display: block;
                image-rendering: -webkit-optimize-contrast;
                image-rendering: crisp-edges;
              }
              
              .footer {
                text-align: center;
                color: #64748b;
                font-size: 12px;
                line-height: 1.6;
                width: 100%;
                margin-top: 15px;
              }
              
              .footer p {
                margin: 0;
                padding: 3px 0;
              }
              
              @media print {
                html, body {
                  width: 210mm;
                  height: 297mm;
                }
                
                body {
                  background: white;
                  margin: 0;
                  padding: 0;
                }
                
                .container {
                  page-break-inside: avoid;
                  page-break-after: avoid;
                }
                
                .id-card-wrapper {
                  page-break-inside: avoid;
                  page-break-after: avoid;
                }
              }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>Katolikong Pinoy sa Bahrain</h1>
                <p>Official Digital ID Profile</p>
              </div>
              
              <div class="id-card-wrapper">
                <div class="id-card">
                  <img src="data:image/png;base64,${uri}" alt="Digital ID Card" />
                </div>
              </div>
              
              <div class="footer">
                <p style="margin-top: 8px; font-size: 11px;">© ${new Date().getFullYear()} KPB IT</p>
              </div>
            </div>
          </body>
        </html>
      `;

      console.log("Generating PDF...");
      const { uri: pdfUri } = await Print.printToFileAsync({ 
        html,
        width: 595,
        height: 842,
      });
      
      console.log("PDF generated successfully:", pdfUri);

      // Check if sharing is available
      const isSharingAvailable = await Sharing.isAvailableAsync();
      
      if (!isSharingAvailable) {
        Alert.alert("Error", "Sharing is not available on this device");
        return;
      }

      console.log("Sharing PDF...");
      await Sharing.shareAsync(pdfUri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Share Digital ID Card',
        UTI: 'com.adobe.pdf',
      });
      
      console.log("PDF shared successfully");
    } catch (error) {
      console.error("Error sharing:", error);
      Alert.alert("Error", "Failed to generate or share PDF. Please try again.");
    }
  };

  const handleDownload = async () => {
    try {
      if (Platform.OS === "web") {
        Alert.alert("Download", "Download feature is available on mobile devices only");
        return;
      }

      // Request media library permissions
      if (!mediaPermission?.granted) {
        const result = await requestMediaPermission();
        if (!result.granted) {
          Alert.alert(
            "Permission Required",
            "Please allow access to save the ID card to your gallery.",
            [{ text: "OK" }]
          );
          return;
        }
      }

      Alert.alert(
        "Download ID Card",
        "Your ID card will be saved to your device gallery as a JPG image.",
        [
          { text: "Cancel", style: "cancel" },
          { 
            text: "Download", 
            onPress: async () => {
              try {
                console.log("Starting ID card capture...");
                
                // Determine which card reference to use
                const cardRef = member?.isExecom ? idCardRef : standardCardRef;
                
                if (!cardRef || !cardRef.current) {
                  console.error("Card ref not available");
                  Alert.alert(
                    "Error",
                    "Unable to capture ID card. Please try again.",
                    [{ text: "OK" }]
                  );
                  return;
                }

                // Add a small delay to ensure the view is fully rendered
                await new Promise(resolve => setTimeout(resolve, 300));
                
                // Capture the ID card as image
                const uri = await captureRef(cardRef, {
                  format: 'jpg',
                  quality: 0.9,
                  result: 'tmpfile',
                });
                
                console.log("ID card captured, URI:", uri);
                console.log("Saving to gallery...");
                
                // Save to gallery
                const asset = await MediaLibrary.createAssetAsync(uri);
                console.log("Asset created:", asset.id);
                
                try {
                  await MediaLibrary.createAlbumAsync('KPB ID Cards', asset, false);
                } catch (albumError) {
                  console.log("Album creation note:", albumError);
                }
                
                console.log("ID card saved successfully");
                
                Alert.alert(
                  "Success",
                  "Your ID card has been saved to your gallery!",
                  [{ text: "OK" }]
                );
              } catch (error) {
                console.error("Error saving ID card:", error);
                Alert.alert(
                  "Error",
                  "Failed to save ID card. Please try again.",
                  [{ text: "OK" }]
                );
              }
            }
          },
        ]
      );
    } catch (error) {
      console.error("Error in handleDownload:", error);
      Alert.alert(
        "Error",
        "An unexpected error occurred. Please try again.",
        [{ text: "OK" }]
      );
    }
  };

  const handleTakePhoto = async () => {
    if (!permission) {
      return;
    }

    if (!permission.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert(
          "Camera Permission Required",
          "Please allow camera access to take your ID photo.",
          [{ text: "OK" }]
        );
        return;
      }
    }

    setShowCamera(true);
  };

  const handleRemovePhoto = async () => {
    Alert.alert(
      "Remove Photo",
      "Are you sure you want to remove your ID photo?",
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              setIsUploadingPhoto(true);
              
              console.log('Removing photo from member profile...');
              const result = await updateMember({
                ...member,
                photoUri: '',
              } as any);
              
              setPhotoUri(null);
              setIsUploadingPhoto(false);
              
              if (result.error) {
                console.error('Error removing photo:', result.error);
                Alert.alert('Error', 'Failed to remove photo. Please try again.');
              } else {
                console.log('Photo removed successfully');
                Alert.alert('Success', 'Photo removed successfully!');
              }
            } catch (error) {
              console.error('Error removing photo:', error);
              Alert.alert('Error', 'Failed to remove photo. Please try again.');
              setIsUploadingPhoto(false);
            }
          }
        }
      ]
    );
  };

  const capturePhoto = async () => {
    if (cameraRef.current) {
      try {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.8,
          base64: false,
        });
        
        if (photo?.uri && member && user) {
          setShowCamera(false);
          setIsUploadingPhoto(true);
          
          console.log('Uploading photo to Supabase Storage...');
          const { url, error: uploadError } = await uploadMemberPhoto(user.id, photo.uri);
          
          if (uploadError || !url) {
            console.error('Error uploading photo:', uploadError);
            Alert.alert('Error', 'Failed to upload photo. Please try again.');
            setIsUploadingPhoto(false);
            return;
          }
          
          console.log('Photo uploaded successfully. URL:', url);
          setPhotoUri(url);
          
          console.log('Saving photo URL to member profile...');
          const result = await updateMember({
            photoUri: url,
          });
          
          setIsUploadingPhoto(false);
          
          if (result.error) {
            console.error('Error saving photo URL:', result.error);
            Alert.alert('Error', 'Photo uploaded but failed to save to profile. Please try again.');
          } else {
            console.log('Photo saved successfully to member profile');
            Alert.alert('Success', 'Photo uploaded and saved successfully!');
          }
        }
      } catch (error) {
        console.error('Error taking photo:', error);
        Alert.alert('Error', 'Failed to take photo. Please try again.');
        setIsUploadingPhoto(false);
      }
    }
  };

  const renderCameraModal = () => {
    if (Platform.OS === 'web') {
      return (
        <Modal
          visible={showCamera}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setShowCamera(false)}
        >
          <View style={styles.cameraContainer}>
            <View style={styles.cameraHeader}>
              <TouchableOpacity
                style={styles.cameraCloseButton}
                onPress={() => setShowCamera(false)}
              >
                <X color="#ffffff" size={24} />
              </TouchableOpacity>
              <Text style={styles.cameraTitle}>Take ID Photo</Text>
              <View style={styles.cameraHeaderSpacer} />
            </View>
            
            <View style={styles.webCameraPlaceholder}>
              <Camera color="#ffffff" size={64} />
              <Text style={styles.webCameraText}>
                Camera not available on web.
                Please use a mobile device to take your ID photo.
              </Text>
              <TouchableOpacity
                style={styles.webCameraButton}
                onPress={() => setShowCamera(false)}
              >
                <Text style={styles.webCameraButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      );
    }

    return (
      <Modal
        visible={showCamera}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setShowCamera(false)}
      >
        <View style={styles.cameraContainer}>
          <View style={styles.cameraHeader}>
            <TouchableOpacity
              style={styles.cameraCloseButton}
              onPress={() => setShowCamera(false)}
            >
              <X color="#ffffff" size={24} />
            </TouchableOpacity>
            <Text style={styles.cameraTitle}>Take ID Photo</Text>
            <View style={styles.cameraHeaderSpacer} />
          </View>
          
          <CameraView
            ref={cameraRef}
            style={styles.camera}
            facing={'front' as CameraType}
          >
            <View style={styles.cameraOverlay}>
              <View style={styles.photoFrame} />
              <Text style={styles.cameraInstructions}>
                Position your face within the frame
              </Text>
            </View>
          </CameraView>
          
          <View style={styles.cameraControls}>
            <TouchableOpacity
              style={styles.captureButton}
              onPress={capturePhoto}
            >
              <View style={styles.captureButtonInner} />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  };



  // If no member, the tabs layout will redirect to setup
  if (!member) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loginPrompt}>
          <Image 
            source={{ uri: APP_LOGO_URL }} 
            style={styles.promptLogo}
            resizeMode="contain"
          />
          <Text style={styles.promptTitle}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Check if user has execom access
  const isExecom = member.isExecom === true;
  const isVerified = member.verified !== false;

  // Standard Digital ID for non-execom users
  if (!isExecom) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView style={styles.scrollContainer}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Digital ID Card</Text>
          <Text style={styles.headerSubtitle}>Standard Member</Text>
        </View>

        <View style={styles.cardContainer}>
          <View 
            ref={standardCardRef} 
            collapsable={false}
            style={styles.standardCard}
          >
            <View style={styles.standardCardHeader}>
              <View style={styles.standardLogo}>
                <Image 
                  source={{ uri: APP_LOGO_URL }} 
                  style={styles.logoImage}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.churchInfo}>
                <Text style={styles.standardChurchName}>Katolikong Pinoy</Text>
                <Text style={styles.standardChurchLocation}>sa Bahrain</Text>
              </View>
            </View>

            {isVerified ? (
              <View style={styles.standardPhotoQrSection}>
                <View style={styles.standardPhotoWrapper}>
                  <TouchableOpacity 
                    style={styles.standardPhotoContainerVerified}
                    onPress={handleTakePhoto}
                    disabled={isUploadingPhoto}
                  >
                    {isUploadingPhoto ? (
                      <View style={styles.standardPhotoPlaceholderVerified}>
                        <ActivityIndicator size="large" color="#2563eb" />
                        <Text style={styles.standardPhotoTextVerified}>Uploading...</Text>
                      </View>
                    ) : photoUri && photoUri.trim() ? (
                      <Image 
                        source={{ uri: photoUri }} 
                        style={styles.standardPhotoImageVerified}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.standardPhotoPlaceholderVerified}>
                        <Camera color="#94a3b8" size={36} />
                        <Text style={styles.standardPhotoTextVerified}>Tap to add photo</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  {photoUri && photoUri.trim() && !isUploadingPhoto && (
                    <TouchableOpacity 
                      style={styles.removePhotoButton}
                      onPress={handleRemovePhoto}
                    >
                      <X color="#ffffff" size={10} />
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.standardQrContainer}>
                  <View style={styles.standardQrCodeWrapper}>
                    <QRCode
                      value={member.memberId || 'MEMBER-ID'}
                      size={70}
                      color="#1e293b"
                      backgroundColor="#ffffff"
                    />
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.standardPhotoQrSection}>
                <View style={styles.standardPhotoWrapper}>
                  <TouchableOpacity 
                    style={styles.standardPhotoContainerVerified}
                    onPress={handleTakePhoto}
                    disabled={isUploadingPhoto}
                  >
                    {isUploadingPhoto ? (
                      <View style={styles.standardPhotoPlaceholderVerified}>
                        <ActivityIndicator size="large" color="#2563eb" />
                        <Text style={styles.standardPhotoTextVerified}>Uploading...</Text>
                      </View>
                    ) : photoUri && photoUri.trim() ? (
                      <Image 
                        source={{ uri: photoUri }} 
                        style={styles.standardPhotoImageVerified}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.standardPhotoPlaceholderVerified}>
                        <Camera color="#94a3b8" size={36} />
                        <Text style={styles.standardPhotoTextVerified}>Tap to add photo</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  {photoUri && photoUri.trim() && !isUploadingPhoto && (
                    <TouchableOpacity 
                      style={styles.removePhotoButton}
                      onPress={handleRemovePhoto}
                    >
                      <X color="#ffffff" size={10} />
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.standardQrContainer}>
                  <View style={styles.standardQrCodeWrapper}>
                    <QRCode
                      value={member.memberId || 'MEMBER-ID'}
                      size={70}
                      color="#1e293b"
                      backgroundColor="#ffffff"
                    />
                  </View>
                </View>
              </View>
            )}

            <View style={styles.standardMemberInfoSectionVerified}>
              <View style={styles.standardNameRowVerified}>
                <Text style={styles.standardMemberNameVerified}>
                  {member.firstName} {member.lastName}
                </Text>
                {isVerified && (
                  <Image 
                    source={{ uri: 'https://r2-pub.rork.com/generated-images/6c33887f-cf32-445c-b49c-f7abb30d1818.png' }} 
                    style={styles.standardNameVerifiedIconImage}
                  />
                )}
              </View>
              
              <View style={styles.standardDetailsCompactRow}>
                <View style={styles.standardDetailCompactItem}>
                  <Text style={styles.standardDetailCompactLabel}>ID</Text>
                  <Text style={styles.standardDetailCompactValue}>{member.memberId}</Text>
                </View>
                
                <View style={styles.standardDetailDivider} />
                
                <View style={styles.standardDetailCompactItem}>
                  <Text style={styles.standardDetailCompactLabel}>Issued</Text>
                  <Text style={styles.standardDetailCompactValue}>{formatDateToYYYYMMDD(member.joinDate)}</Text>
                </View>
                
                {isVerified && (
                  <>
                    <View style={styles.standardDetailDivider} />
                    
                    <View style={styles.standardDetailCompactItem}>
                      <Text style={styles.standardDetailCompactLabel}>Valid Until</Text>
                      <Text style={styles.standardDetailCompactValue}>
                        {member.verifiedValidUntil ? formatDateToYYYYMMDD(member.verifiedValidUntil) : (() => {
                          const joinDate = new Date(member.joinDate || new Date());
                          const validUntilDate = new Date(joinDate);
                          validUntilDate.setFullYear(validUntilDate.getFullYear() + 5);
                          return formatDateToYYYYMMDD(validUntilDate);
                        })()}
                      </Text>
                    </View>
                  </>
                )}
              </View>
            </View>

            {isVerified && (
              <View style={styles.standardContactSection}>
                <Text style={styles.standardContactTitle}>Contact Information</Text>
                <View style={styles.standardContactRow}>
                  <Text style={styles.standardContactLabel}>Email:</Text>
                  <Text style={styles.standardContactValue}>{member.email}</Text>
                </View>
                <View style={styles.standardContactRow}>
                  <Text style={styles.standardContactLabel}>Phone:</Text>
                  <Text style={styles.standardContactValue}>{member.phone}</Text>
                </View>
                {(member.buildingName || member.blockNumber || member.areaCity) && (
                  <View style={styles.standardContactRow}>
                    <Text style={styles.standardContactLabel}>Address:</Text>
                    <Text style={styles.standardContactValue}>
                      {member.buildingName && `${member.buildingName}, `}
                      {member.blockNumber && `Block ${member.blockNumber}, `}
                      {member.areaCity}
                    </Text>
                  </View>
                )}
                {member.birthday && (
                  <View style={styles.standardContactRow}>
                    <Text style={styles.standardContactLabel}>Birthday:</Text>
                    <Text style={styles.standardContactValue}>{member.birthday}</Text>
                  </View>
                )}
              </View>
            )}

            {isVerified && member.role && (
              <View style={styles.standardRoleMinistrySection}>
                <View style={styles.standardRoleBadge}>
                  <Text style={styles.standardRoleBadgeText}>{member.role.toUpperCase()}</Text>
                </View>
              </View>
            )}
            
            <View style={styles.standardFooter}>
              {isVerified && !member.role ? (
                <Text style={styles.standardFooterText}>Standard Member</Text>
              ) : !isVerified ? (
                <Text style={styles.standardFooterUnverifiedText}>UNVERIFIED</Text>
              ) : null}
            </View>
          </View>
        </View>

        {isVerified && (
          <View style={styles.actions}>
            <TouchableOpacity style={styles.standardActionButton} onPress={handleDownload}>
              <Download color="#64748b" size={18} />
              <Text style={styles.standardActionText}>Download</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.standardActionButton} onPress={handleShare}>
              <Share2 color="#64748b" size={18} />
              <Text style={styles.standardActionText}>Share</Text>
            </TouchableOpacity>
          </View>
        )}

        {isVerified ? (
          <View style={styles.infoBox}>
            <View style={styles.infoHeader}>
              <Shield color="#2563eb" size={20} />
              <Text style={styles.infoTitle}>About Your ID Card</Text>
            </View>
            <Text style={styles.infoText}>
              This digital ID card serves as your official identification within the
              Katolikong Pinoy sa Bahrain community. The QR code contains your unique
              member ID for quick verification at church events and activities.
            </Text>
            <View style={styles.verificationInfo}>
              <CheckCircle color="#10b981" size={16} />
              <Text style={styles.verificationInfoText}>
                Your account is verified and authenticated
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.verificationPrompt}>
            <View style={styles.verificationCard}>
              <Shield color="#ef4444" size={40} />
              <Text style={styles.verificationTitle}>Account Verification Required</Text>
              <Text style={styles.verificationDescription}>
                Please contact KPB Admin to verify your account and unlock all features
              </Text>
              <View style={styles.verificationSteps}>
                <View style={styles.verificationStep}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>1</Text>
                  </View>
                  <Text style={styles.stepText}>Contact KPB Admin</Text>
                </View>
                <View style={styles.verificationStep}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>2</Text>
                  </View>
                  <Text style={styles.stepText}>Provide required documents</Text>
                </View>
                <View style={styles.verificationStep}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>3</Text>
                  </View>
                  <Text style={styles.stepText}>Get verified status</Text>
                </View>
              </View>
              <TouchableOpacity 
                style={styles.contactAdminButton}
                onPress={() => {
                  const whatsappNumber = helpSettings?.whatsappNumber;
                  if (whatsappNumber) {
                    const phoneNumber = whatsappNumber.replace(/[^0-9]/g, '');
                    const message = encodeURIComponent('Hello, I need help verifying my KPB account.');
                    const url = `https://wa.me/${phoneNumber}?text=${message}`;
                    Linking.openURL(url).catch(err => {
                      console.error('Error opening WhatsApp:', err);
                      Alert.alert('Error', 'Unable to open WhatsApp. Please try again.');
                    });
                  } else {
                    Alert.alert('Contact Info', 'Support contact information is not available at the moment. Please try again later.');
                  }
                }}
              >
                <Text style={styles.contactAdminButtonText}>Contact Admin</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        </ScrollView>
        {renderCameraModal()}
      </SafeAreaView>
    );
  }



  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollContainer}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Digital ID Card</Text>
        <Text style={styles.headerSubtitle}>Execom Member Identification</Text>
      </View>

      <View style={styles.cardContainer}>
        <View 
          ref={idCardRef}
          collapsable={false}
        >
          <LinearGradient
            colors={["#1e3a8a", "#2563eb", "#3b82f6"]}
            style={styles.idCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
          <View style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <View style={styles.churchLogo}>
                <Image 
                  source={{ uri: APP_LOGO_URL }} 
                  style={styles.execomLogoImage}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.churchInfo}>
                <Text style={styles.churchName}>Katolikong Pinoy</Text>
                <Text style={styles.churchLocation}>sa Bahrain</Text>
              </View>
              {isExecom && (
                <View style={styles.execomBadge}>
                  <Crown color="#fbbf24" size={20} />
                </View>
              )}
            </View>

            {isVerified && (
              <View style={styles.photoQrRow}>
                <View style={styles.photoQrLeft}>
                  <View style={styles.execomPhotoWrapper}>
                    <TouchableOpacity 
                      style={styles.photoContainerCompact}
                      onPress={handleTakePhoto}
                      disabled={isUploadingPhoto}
                    >
                      {isUploadingPhoto ? (
                        <View style={styles.photoPlaceholderCompact}>
                          <ActivityIndicator size="large" color="#2563eb" />
                          <Text style={styles.photoPlaceholderTextCompact}>Uploading...</Text>
                        </View>
                      ) : photoUri && photoUri.trim() ? (
                        <Image 
                          source={{ uri: photoUri }} 
                          style={styles.photoImageCompact}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.photoPlaceholderCompact}>
                          <Camera color="#94a3b8" size={36} />
                          <Text style={styles.photoPlaceholderTextCompact}>Tap to add photo</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                    {photoUri && photoUri.trim() && !isUploadingPhoto && (
                      <TouchableOpacity 
                        style={styles.removePhotoButtonExecom}
                        onPress={handleRemovePhoto}
                      >
                        <X color="#ffffff" size={10} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <View style={styles.photoQrRight}>
                  <View style={styles.qrCodeCompact}>
                    <QRCode
                      value={member.memberId || 'MEMBER-ID'}
                      size={70}
                      color="#1e3a8a"
                      backgroundColor="#ffffff"
                    />
                  </View>
                </View>
              </View>
            )}

            {!isVerified && (
              <View style={styles.photoSection}>
                <View style={styles.execomPhotoWrapperUnverified}>
                  <TouchableOpacity 
                    style={styles.photoContainer}
                    onPress={handleTakePhoto}
                    disabled={isUploadingPhoto}
                  >
                    {isUploadingPhoto ? (
                      <View style={styles.photoPlaceholder}>
                        <ActivityIndicator size="large" color="#ffffff" />
                        <Text style={styles.photoPlaceholderText}>Uploading...</Text>
                      </View>
                    ) : photoUri && photoUri.trim() ? (
                      <Image 
                        source={{ uri: photoUri }} 
                        style={styles.photoImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.photoPlaceholder}>
                        <Camera color="#ffffff" size={32} />
                        <Text style={styles.photoPlaceholderText}>Tap to add photo</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  {photoUri && photoUri.trim() && !isUploadingPhoto && (
                    <TouchableOpacity 
                      style={styles.removePhotoButtonExecomUnverified}
                      onPress={handleRemovePhoto}
                    >
                      <X color="#ffffff" size={10} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            <View style={styles.execomNameAndDetailsSection}>
              <View style={styles.execomNameRow}>
                <Text style={styles.execomMemberName}>
                  {member.firstName} {member.lastName}
                </Text>
                {isVerified && (
                  <Image 
                    source={{ uri: 'https://r2-pub.rork.com/generated-images/6c33887f-cf32-445c-b49c-f7abb30d1818.png' }} 
                    style={styles.execomNameVerifiedIconImage}
                  />
                )}
              </View>
              
              <View style={styles.execomMemberDetails}>
                <View style={styles.compactDetailsRow}>
                  <View style={styles.compactDetailItem}>
                    <Text style={styles.compactDetailLabel}>ID</Text>
                    <Text style={styles.compactDetailValue}>{member.memberId}</Text>
                  </View>
                  <View style={styles.compactDetailSeparator} />
                  <View style={styles.compactDetailItem}>
                    <Text style={styles.compactDetailLabel}>Issued</Text>
                    <Text style={styles.compactDetailValue}>{formatDateToYYYYMMDD(member.joinDate)}</Text>
                  </View>
                  <View style={styles.compactDetailSeparator} />
                  <View style={styles.compactDetailItem}>
                    <Text style={styles.compactDetailLabel}>Valid Until</Text>
                    <Text style={styles.compactDetailValue}>
                      {member.verifiedValidUntil ? formatDateToYYYYMMDD(member.verifiedValidUntil) : (() => {
                        const joinDate = new Date(member.joinDate || new Date());
                        const validUntilDate = new Date(joinDate);
                        validUntilDate.setFullYear(validUntilDate.getFullYear() + 5);
                        return formatDateToYYYYMMDD(validUntilDate);
                      })()}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {isVerified && member.role && (
              <View style={styles.enhancedRoleSection}>
                <Text style={styles.enhancedRoleValue}>{member.role}</Text>
              </View>
            )}



            <View style={styles.compactExecomContactDetails}>
              <View style={styles.compactExecomContactItem}>
                <Mail color="#2563eb" size={12} />
                <Text style={styles.compactExecomContactValueRightAligned}>{member.email}</Text>
              </View>
              
              <View style={styles.compactExecomContactItem}>
                <Phone color="#2563eb" size={12} />
                <Text style={styles.compactExecomContactValueRightAligned}>{member.phone}</Text>
              </View>
              
              {(member.buildingName || member.blockNumber || member.areaCity) && (
                <View style={styles.compactExecomContactItem}>
                  <MapPin color="#2563eb" size={12} />
                  <Text style={styles.compactExecomContactValueRightAligned}>
                    {member.buildingName && `${member.buildingName}, `}
                    {member.blockNumber && `Block ${member.blockNumber}, `}
                    {member.areaCity}
                  </Text>
                </View>
              )}
              
              {member.birthday && (
                <View style={styles.compactExecomContactItem}>
                  <Calendar color="#2563eb" size={12} />
                  <Text style={styles.compactExecomContactValueRightAligned}>{member.birthday}</Text>
                </View>
              )}
            </View>

            <View style={styles.execomFooter}>
              <Text style={styles.execomFooterText}>EXECOM MEMBER</Text>
            </View>


          </View>
          </LinearGradient>
        </View>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionButton} onPress={handleDownload}>
          <Download color="#2563eb" size={20} />
          <Text style={[styles.actionButtonText, { marginLeft: 8 }]}>Download</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={handleShare}>
          <Share2 color="#2563eb" size={20} />
          <Text style={[styles.actionButtonText, { marginLeft: 8 }]}>Share</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.infoBox}>
        <View style={styles.infoHeader}>
          <Shield color="#2563eb" size={20} />
          <Text style={styles.infoTitle}>About Your ID Card</Text>
        </View>
        <Text style={styles.infoText}>
          This digital ID card serves as your official identification within the
          Katolikong Pinoy sa Bahrain community. The QR code contains your unique
          member ID for quick verification at church events and activities.
        </Text>
        {isVerified && (
          <View style={styles.verificationInfo}>
            <CheckCircle color="#10b981" size={16} />
            <Text style={styles.verificationInfoText}>
              Your account is verified and authenticated
            </Text>
          </View>
        )}
      </View>
      </ScrollView>
      {renderCameraModal()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingVertical: 20,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold" as const,
    color: "#1e293b",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: "#64748b",
  },
  execomContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    paddingVertical: 48,
  },
  execomIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  execomTitle: {
    fontSize: 28,
    fontWeight: "bold" as const,
    color: "#1e293b",
    marginBottom: 8,
  },
  execomSubtitle: {
    fontSize: 18,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 16,
  },
  execomDescription: {
    fontSize: 15,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 32,
  },
  execomButton: {
    backgroundColor: "#f59e0b",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  execomButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600" as const,
  },
  execomBadge: {
    position: "absolute",
    top: 8,
    right: 8,
  },
  cardContainer: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  idCard: {
    borderRadius: 20,
    padding: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 12,
  },
  cardContent: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  churchLogo: {
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  churchInfo: {
    flex: 1,
  },
  churchName: {
    fontSize: 18,
    fontWeight: "bold" as const,
    color: "#1e293b",
  },
  churchLocation: {
    fontSize: 14,
    color: "#64748b",
  },
  photoSection: {
    alignItems: "center",
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  photoQrRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
    paddingHorizontal: 8,
    gap: 12,
  },
  photoQrLeft: {
    flex: 1.4,
    alignItems: "center",
  },
  photoQrRight: {
    flex: 0.8,
    alignItems: "center",
  },
  photoContainerCompact: {
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  photoImageCompact: {
    width: 150,
    height: 190,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "#ffffff",
  },
  photoPlaceholderCompact: {
    width: 150,
    height: 190,
    borderRadius: 16,
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#cbd5e1",
    borderStyle: "dashed",
  },
  photoPlaceholderTextCompact: {
    fontSize: 11,
    color: "#64748b",
    textAlign: "center",
    marginTop: 8,
    fontWeight: "600" as const,
  },
  execomPhotoWrapper: {
    position: "relative" as const,
    alignItems: "center",
  },
  execomPhotoWrapperUnverified: {
    position: "relative" as const,
    alignItems: "center",
  },
  removePhotoButton: {
    position: "absolute" as const,
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  removePhotoButtonExecom: {
    position: "absolute" as const,
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  removePhotoButtonExecomUnverified: {
    position: "absolute" as const,
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  qrCodeCompact: {
    padding: 10,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  qrTextCompact: {
    fontSize: 10,
    color: "#64748b",
    fontWeight: "500" as const,
    textAlign: "center",
  },
  photoContainer: {
    position: "relative",
    alignSelf: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  photoPlaceholder: {
    width: 120,
    height: 150,
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#e2e8f0",
    borderStyle: "dashed",
  },
  verifiedBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#10b981",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#ffffff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  memberMainInfo: {
    flex: 1,
    paddingTop: 8,
  },
  memberFullName: {
    fontSize: 20,
    fontWeight: "bold" as const,
    color: "#1e293b",
    marginBottom: 2,
  },
  memberUsername: {
    fontSize: 14,
    color: "#6366f1",
    marginBottom: 4,
  },
  memberRole: {
    fontSize: 16,
    color: "#1e293b",
    marginBottom: 8,
    fontWeight: "600" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
    alignSelf: "flex-start",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  verifiedTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#dbeafe",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: "600" as const,
    color: "#2563eb",
    marginLeft: 4,
  },
  verifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  verifiedStatusText: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#10b981",
    marginLeft: 8,
  },
  idDetails: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  idRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  idLabel: {
    fontSize: 14,
    color: "#64748b",
  },
  idValue: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#1e293b",
    flex: 1,
    textAlign: "right",
  },
  contactDetails: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    marginTop: 0,
  },
  compactContactDetails: {
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    padding: 8,
    marginBottom: 16,
    marginTop: 0,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  compactContactRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 6,
    marginBottom: 2,
  },
  compactContactLabel: {
    fontSize: 14,
    marginRight: 8,
    width: 20,
    textAlign: "center",
  },
  compactContactValue: {
    fontSize: 12,
    color: "#1e293b",
    fontWeight: "500" as const,
    flex: 1,
    lineHeight: 16,
  },
  modernContactDetails: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    marginTop: 0,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  modernContactItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  modernContactIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f8fafc",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  modernContactEmoji: {
    fontSize: 16,
  },
  modernContactContent: {
    flex: 1,
    paddingTop: 2,
  },
  modernContactLabel: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "500" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  modernContactValue: {
    fontSize: 13,
    color: "#1e293b",
    fontWeight: "600" as const,
    lineHeight: 18,
    flexWrap: "wrap",
  },
  comprehensiveContactDetails: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    marginTop: 0,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  comprehensiveContactItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    minHeight: 48,
  },
  comprehensiveContactIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#eff6ff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
    borderWidth: 1.5,
    borderColor: "#bfdbfe",
    shadowColor: "#2563eb",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  comprehensiveContactContent: {
    flex: 1,
    paddingVertical: 2,
  },
  comprehensiveContactLabel: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "600" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  comprehensiveContactValue: {
    fontSize: 14,
    color: "#1e293b",
    fontWeight: "600" as const,
    lineHeight: 20,
    flexWrap: "wrap",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1e293b",
    marginBottom: 12,
  },
  qrSection: {
    alignItems: "center",
    paddingVertical: 12,
    marginBottom: 12,
    marginTop: 0,
  },
  qrCode: {
    padding: 10,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#e2e8f0",
    marginBottom: 8,
  },
  qrText: {
    fontSize: 12,
    color: "#64748b",
  },
  actions: {
    flexDirection: "row",
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2563eb",
    marginHorizontal: 6,
  },
  actionButtonText: {
    color: "#2563eb",
    fontSize: 15,
    fontWeight: "600" as const,
  },
  infoBox: {
    marginHorizontal: 24,
    marginBottom: 32,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1e293b",
    marginLeft: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#64748b",
    lineHeight: 20,
  },
  verificationInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  verificationInfoText: {
    fontSize: 14,
    color: "#10b981",
    marginLeft: 8,
    fontWeight: "500" as const,
  },
  // Login prompt styles
  loginPrompt: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  promptLogo: {
    width: 120,
    height: 120,
    marginBottom: 24,
  },
  promptTitle: {
    fontSize: 24,
    fontWeight: "bold" as const,
    color: "#1e293b",
    textAlign: "center",
    marginBottom: 8,
  },
  promptSubtitle: {
    fontSize: 18,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 16,
  },
  promptDescription: {
    fontSize: 16,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 32,
  },
  promptActions: {
    width: "100%",
    gap: 12,
  },
  loginButton: {
    backgroundColor: "#2563eb",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  loginButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600" as const,
  },
  registerButton: {
    backgroundColor: "#ffffff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2563eb",
    gap: 8,
  },
  registerButtonText: {
    color: "#2563eb",
    fontSize: 16,
    fontWeight: "600" as const,
  },

  // Standard ID card styles
  standardCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 3,
    borderColor: "#dc2626",
  },
  standardCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  standardLogo: {
    width: 32,
    height: 32,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  standardChurchName: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1e293b",
  },
  standardChurchLocation: {
    fontSize: 12,
    color: "#64748b",
  },
  standardPhotoSection: {
    alignItems: "center",
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  standardUnverifiedPhotoInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  standardUnverifiedPhotoContainer: {
    width: 90,
    height: 90,
    borderRadius: 45,
    overflow: "hidden",
    marginRight: 16,
  },
  standardUnverifiedPhotoImage: {
    width: 90,
    height: 90,
  },
  standardUnverifiedPhotoPlaceholder: {
    width: 90,
    height: 90,
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
  },
  standardUnverifiedMemberInfo: {
    flex: 1,
    justifyContent: "center",
  },
  standardUnverifiedMemberName: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#1e293b",
    marginBottom: 4,
  },
  standardUnverifiedMemberId: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 2,
    fontWeight: "500" as const,
  },
  standardUnverifiedMemberRole: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500" as const,
  },
  standardPhotoQrSection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
    paddingHorizontal: 8,
    gap: 16,
  },
  standardQrContainer: {
    flex: 1,
    alignItems: "center",
  },
  standardQrCodeWrapper: {
    padding: 10,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  standardQrLabel: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "600" as const,
    textAlign: "center",
  },
  standardPhotoWrapper: {
    flex: 1,
    alignItems: "center",
    position: "relative" as const,
  },
  standardPhotoContainerVerified: {
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  standardPhotoImageVerified: {
    width: 150,
    height: 190,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "#e2e8f0",
  },
  standardPhotoPlaceholderVerified: {
    width: 150,
    height: 190,
    borderRadius: 16,
    backgroundColor: "#f8fafc",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#cbd5e1",
    borderStyle: "dashed",
  },
  standardPhotoTextVerified: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    marginTop: 10,
    fontWeight: "600" as const,
  },
  standardMemberInfoSection: {
    alignItems: "center",
    marginBottom: 20,
    paddingHorizontal: 8,
    paddingVertical: 12,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  standardMemberInfoSectionVerified: {
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  standardPhotoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#f8fafc",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
    borderWidth: 2,
    borderColor: "#cbd5e1",
    borderStyle: "dashed",
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  standardVerifiedBadge: {
    position: "absolute",
    bottom: -3,
    right: -3,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#10b981",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#ffffff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  standardNameRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2,
  },
  standardNameRowVerified: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  standardNameVerifiedIcon: {
    marginLeft: 8,
  },
  standardNameVerifiedIconImage: {
    width: 24,
    height: 24,
    marginLeft: 8,
  },

  standardMemberName: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1e293b",
    marginBottom: 2,
  },
  standardMemberNameVerified: {
    fontSize: 26,
    fontWeight: "800" as const,
    color: "#0f172a",
    letterSpacing: 0.3,
    textAlign: "center",
  },
  standardMemberId: {
    fontSize: 13,
    color: "#475569",
    marginBottom: 3,
    fontWeight: "500" as const,
  },
  standardMemberRole: {
    fontSize: 13,
    color: "#64748b",
    fontWeight: "500" as const,
  },
  standardValidityText: {
    fontSize: 13,
    color: "#10b981",
    fontWeight: "600" as const,
    marginTop: 3,
  },
  standardDetailsGrid: {
    flexDirection: "column",
    gap: 12,
  },
  standardDetailCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  standardDetailCardLabel: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "600" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 1,
    marginBottom: 6,
  },
  standardDetailCardValue: {
    fontSize: 16,
    color: "#0f172a",
    fontWeight: "700" as const,
    letterSpacing: 0.3,
  },
  standardDetailCardValueGreen: {
    fontSize: 16,
    color: "#10b981",
    fontWeight: "700" as const,
    letterSpacing: 0.3,
  },
  standardDetailsCompactRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  standardDetailCompactItem: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 2,
  },
  standardDetailDivider: {
    width: 1,
    height: 32,
    backgroundColor: "#e2e8f0",
    marginHorizontal: 2,
  },
  standardDetailCompactLabel: {
    fontSize: 9,
    color: "#64748b",
    fontWeight: "600" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 0.3,
    marginBottom: 3,
  },
  standardDetailCompactValue: {
    fontSize: 12,
    color: "#0f172a",
    fontWeight: "700" as const,
    textAlign: "center",
  },
  standardDetailCompactValueGreen: {
    fontSize: 12,
    color: "#10b981",
    fontWeight: "700" as const,
    textAlign: "center",
  },
  standardQrSection: {
    alignItems: "center",
    paddingVertical: 20,
    marginBottom: 12,
  },
  standardQrText: {
    fontSize: 11,
    color: "#94a3b8",
    marginTop: 8,
  },
  standardFooter: {
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  standardFooterText: {
    fontSize: 12,
    color: "#94a3b8",
    fontWeight: "500" as const,
  },
  standardFooterUnverifiedText: {
    fontSize: 24,
    color: "#ef4444",
    fontWeight: "bold" as const,
    textAlign: "center",
    letterSpacing: 1.5,
    textTransform: "uppercase" as const,
  },
  standardFooterRoleText: {
    fontSize: 22,
    color: "#1e293b",
    fontWeight: "bold" as const,
    textAlign: "center",
    letterSpacing: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#cbd5e1",
    alignSelf: "center",
    minWidth: 140,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    textTransform: "uppercase" as const,
  },
  standardRoleMinistrySection: {
    alignItems: "center",
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  standardRoleBadge: {
    backgroundColor: "#fef2f2",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "#dc2626",
    shadowColor: "#dc2626",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  standardRoleBadgeText: {
    fontSize: 16,
    fontWeight: "800" as const,
    color: "#dc2626",
    letterSpacing: 2,
    textAlign: "center",
  },
  standardActionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginHorizontal: 6,
    gap: 6,
  },
  standardActionText: {
    color: "#64748b",
    fontSize: 14,
    fontWeight: "500" as const,
  },
  // Upgrade prompt styles
  upgradePrompt: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  upgradeCard: {
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  upgradeTitle: {
    fontSize: 20,
    fontWeight: "bold" as const,
    color: "#ffffff",
    marginTop: 12,
    marginBottom: 8,
  },
  upgradeDescription: {
    fontSize: 14,
    color: "#ffffff",
    textAlign: "center",
    marginBottom: 16,
    opacity: 0.9,
  },
  upgradeButton: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  upgradeButtonText: {
    color: "#f59e0b",
    fontSize: 14,
    fontWeight: "600" as const,
  },
  // Verification prompt styles
  verificationPrompt: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  verificationCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 2,
    borderColor: "#fecaca",
  },
  verificationTitle: {
    fontSize: 20,
    fontWeight: "bold" as const,
    color: "#dc2626",
    marginTop: 16,
    marginBottom: 12,
    textAlign: "center",
  },
  verificationDescription: {
    fontSize: 15,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  verificationSteps: {
    width: "100%",
    marginBottom: 24,
  },
  verificationStep: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#ef4444",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  stepNumberText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "bold" as const,
  },
  stepText: {
    fontSize: 15,
    color: "#374151",
    fontWeight: "500" as const,
    flex: 1,
  },
  contactAdminButton: {
    backgroundColor: "#ef4444",
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: "#ef4444",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  contactAdminButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600" as const,
    textAlign: "center",
  },
  logoImage: {
    width: 24,
    height: 24,
  },
  execomLogoImage: {
    width: 32,
    height: 32,
  },
  // Standard contact section styles
  standardContactSection: {
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  standardContactTitle: {
    fontSize: 13,
    fontWeight: "600" as const,
    color: "#1e293b",
    marginBottom: 8,
    textAlign: "center",
  },
  standardContactRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  standardContactLabel: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "500" as const,
  },
  standardContactValue: {
    fontSize: 11,
    color: "#1e293b",
    fontWeight: "400" as const,
    flex: 1,
    textAlign: "right",
    marginLeft: 8,
  },
  enhancedRoleSection: {
    alignItems: "center",
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  enhancedRoleValue: {
    fontSize: 18,
    fontWeight: "800" as const,
    color: "#1e3a8a",
    textAlign: "center",
    textTransform: "uppercase" as const,
    letterSpacing: 1.5,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: "#dbeafe",
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "#1e3a8a",
    minWidth: 140,
    shadowColor: "#1e3a8a",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 5,
  },
  roleMinistrySection: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  roleMinistryTitle: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: "500" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 0.8,
    marginBottom: 8,
    textAlign: "center",
  },
  roleMinistryValue: {
    fontSize: 18,
    fontWeight: "bold" as const,
    color: "#1e293b",
    textAlign: "center",
    textTransform: "uppercase" as const,
    letterSpacing: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#ffffff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    minWidth: 120,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  roleMinistryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  roleMinistryLabel: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500" as const,
  },
  // Camera styles
  cameraContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },
  cameraHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    ...Platform.select({
      ios: {
        paddingTop: 60,
      },
      android: {
        paddingTop: 40,
      },
      web: {
        paddingTop: 20,
      },
    }),
  },
  cameraCloseButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  cameraTitle: {
    fontSize: 18,
    fontWeight: "600" as const,
    color: "#ffffff",
  },
  cameraHeaderSpacer: {
    width: 40,
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
  },
  photoFrame: {
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 4,
    borderColor: "#ffffff",
    borderStyle: "dashed",
    marginBottom: 30,
    shadowColor: "#ffffff",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
  },
  cameraInstructions: {
    fontSize: 18,
    color: "#ffffff",
    textAlign: "center",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    fontWeight: "500" as const,
    letterSpacing: 0.5,
  },
  cameraControls: {
    position: "absolute",
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#ffffff",
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#ffffff",
  },
  webCameraPlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  webCameraText: {
    fontSize: 16,
    color: "#ffffff",
    textAlign: "center",
    marginTop: 20,
    marginBottom: 30,
    lineHeight: 24,
  },
  webCameraButton: {
    backgroundColor: "#2563eb",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  webCameraButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600" as const,
  },
  // Photo styles
  photoImage: {
    width: 120,
    height: 150,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: "#ffffff",
  },
  photoPlaceholderText: {
    fontSize: 11,
    color: "#64748b",
    textAlign: "center",
    marginTop: 6,
    fontWeight: "500" as const,
  },
  standardPhotoImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: "#ffffff",
  },
  standardPhotoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  standardPhotoText: {
    fontSize: 9,
    color: "#64748b",
    textAlign: "center",
    marginTop: 4,
    fontWeight: "500" as const,
  },
  // Execom footer styles
  execomFooter: {
    alignItems: "center",
    paddingTop: 16,
    paddingBottom: 4,
  },
  execomFooterText: {
    fontSize: 28,
    color: "#1e3a8a",
    fontWeight: "900" as const,
    textAlign: "center",
    letterSpacing: 3,
    textTransform: "uppercase" as const,
  },
  execomFooterRoleText: {
    fontSize: 22,
    color: "#1e293b",
    fontWeight: "bold" as const,
    textAlign: "center",
    letterSpacing: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#cbd5e1",
    alignSelf: "center",
    minWidth: 140,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    textTransform: "uppercase" as const,
  },
  // Execom name and details section styles
  execomNameAndDetailsSection: {
    alignItems: "center",
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  execomNameRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  execomMemberName: {
    fontSize: 24,
    fontWeight: "bold" as const,
    color: "#1e293b",
    textAlign: "center",
  },
  execomNameVerifiedIcon: {
    marginLeft: 8,
  },
  execomNameVerifiedIconImage: {
    width: 20,
    height: 20,
    marginLeft: 8,
  },
  execomMemberDetails: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 12,
    width: "100%",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  compactDetailsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  compactDetailItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 4,
  },
  compactDetailSeparator: {
    width: 1,
    height: 32,
    backgroundColor: "#cbd5e1",
    marginHorizontal: 8,
  },
  compactDetailLabel: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "500" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  compactDetailValue: {
    fontSize: 12,
    fontWeight: "600" as const,
    color: "#1e293b",
    textAlign: "center",
  },
  execomDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  execomDetailLabel: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500" as const,
  },
  execomDetailValue: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#1e293b",
    textAlign: "right",
  },
  // Compact execom contact details styles
  compactExecomContactDetails: {
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    padding: 8,
    marginBottom: 16,
    marginTop: 0,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  compactExecomContactItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
    paddingHorizontal: 6,
    marginBottom: 2,
  },
  compactExecomContactValue: {
    fontSize: 11,
    color: "#1e293b",
    fontWeight: "500" as const,
    marginLeft: 8,
    flex: 1,
    lineHeight: 14,
  },
  compactExecomContactValueRightAligned: {
    fontSize: 11,
    color: "#1e293b",
    fontWeight: "500" as const,
    flex: 1,
    lineHeight: 14,
    textAlign: "right",
  },

});